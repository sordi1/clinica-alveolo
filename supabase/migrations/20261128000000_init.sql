-- Clínica Alvéolo: schema inicial
-- Pacientes, consultas e funil (CRM). Equipe acessa tudo; visitantes só marcam consulta via RPC.

create extension if not exists btree_gist with schema extensions;

-- ---------- Equipe ----------
create table public.clinic_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.clinic_staff enable row level security;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.clinic_staff where user_id = (select auth.uid()));
$$;

create policy "equipe vê a própria linha" on public.clinic_staff
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------- Catálogo ----------
create table public.dentists (
  id text primary key,
  name text not null,
  specialty text not null
);
create table public.services (
  id text primary key,
  name text not null,
  duration_min int not null check (duration_min between 15 and 240),
  dentist_ids text[] not null
);
alter table public.dentists enable row level security;
alter table public.services enable row level security;
create policy "catálogo é público" on public.dentists for select to anon, authenticated using (true);
create policy "catálogo é público" on public.services for select to anon, authenticated using (true);

-- ---------- Pacientes ----------
create table public.patients (
  id text primary key default ('pac_' || replace(gen_random_uuid()::text, '-', '')),
  name text not null check (length(name) between 2 and 120),
  phone text not null,
  phone_digits text generated always as (regexp_replace(phone, '\D', '', 'g')) stored,
  email text,
  birth_date date,
  notes text,
  created_at timestamptz not null default now()
);
create unique index patients_phone_digits_key on public.patients (phone_digits);

-- ---------- Consultas ----------
-- intervalo da consulta. Somar minutos a um timestamptz não depende de fuso horário,
-- então é seguro marcar como immutable (exigido pela restrição de exclusão abaixo)
create or replace function public.appointment_range(p_start timestamptz, p_minutes int)
returns tstzrange
language sql
immutable
set search_path = ''
as $$ select tstzrange(p_start, p_start + p_minutes * interval '1 minute') $$;

create table public.appointments (
  id text primary key default ('ag_' || replace(gen_random_uuid()::text, '-', '')),
  patient_id text not null references public.patients (id) on delete cascade,
  service_id text not null references public.services (id),
  dentist_id text not null references public.dentists (id),
  start_at timestamptz not null,
  duration_min int not null,
  status text not null default 'agendada'
    check (status in ('agendada', 'confirmada', 'concluida', 'faltou', 'cancelada')),
  source text not null default 'painel'
    check (source in ('site', 'whatsapp', 'painel', 'indicacao', 'instagram')),
  notes text,
  created_at timestamptz not null default now(),
  -- o banco impede dois horários sobrepostos para o mesmo dentista
  constraint appointments_no_overlap exclude using gist (
    dentist_id with =,
    public.appointment_range(start_at, duration_min) with &&
  ) where (status <> 'cancelada')
);
create index appointments_patient_id_idx on public.appointments (patient_id);
create index appointments_start_at_idx on public.appointments (start_at);

-- ---------- Funil (CRM) ----------
create table public.deals (
  id text primary key default ('neg_' || replace(gen_random_uuid()::text, '-', '')),
  patient_id text not null references public.patients (id) on delete cascade,
  stage text not null check (stage in ('lead', 'avaliacao', 'orcamento', 'tratamento')),
  title text not null,
  value numeric(10, 2),
  source text not null,
  note text,
  updated_at timestamptz not null default now()
);
create index deals_patient_id_idx on public.deals (patient_id);
create index deals_stage_idx on public.deals (stage);

-- ---------- RLS: só a equipe lê e escreve ----------
alter table public.patients enable row level security;
alter table public.appointments enable row level security;
alter table public.deals enable row level security;

do $$
declare t text;
begin
  foreach t in array array['patients', 'appointments', 'deals'] loop
    execute format('create policy "equipe lê" on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "equipe cria" on public.%I for insert to authenticated with check ((select public.is_staff()))', t);
    execute format('create policy "equipe edita" on public.%I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
    execute format('create policy "equipe apaga" on public.%I for delete to authenticated using ((select public.is_staff()))', t);
  end loop;
end $$;

revoke all on public.patients, public.appointments, public.deals, public.clinic_staff from anon;
grant select, insert, update, delete on public.patients, public.appointments, public.deals to authenticated;
grant select on public.clinic_staff to authenticated;
grant select on public.dentists, public.services to anon, authenticated;

-- ---------- RPCs públicas ----------

-- Horários ocupados, sem nenhum dado de paciente
create or replace function public.busy_times(p_from timestamptz, p_to timestamptz)
returns table (start_at timestamptz, duration_min int, dentist_id text, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.start_at, a.duration_min, a.dentist_id, a.status
  from public.appointments a
  where a.status <> 'cancelada'
    and a.start_at >= p_from
    and a.start_at < least(p_to, p_from + interval '62 days');
$$;

-- Marca consulta pelo site ou WhatsApp: acha/cria o paciente, cria a consulta e o card no funil
create or replace function public.book_appointment(
  p_name text,
  p_phone text,
  p_service_id text,
  p_dentist_id text,
  p_start timestamptz,
  p_source text default 'site',
  p_notes text default null
)
returns setof public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service public.services;
  v_patient_id text;
  v_digits text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_local time := (p_start at time zone 'America/Sao_Paulo')::time;
  v_dow int := extract(isodow from (p_start at time zone 'America/Sao_Paulo'));
  v_end time;
  v_appt public.appointments;
begin
  if p_source not in ('site', 'whatsapp') then
    raise exception 'origem inválida';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(v_digits) < 10 then
    raise exception 'Informe nome e telefone com DDD.';
  end if;
  if p_start < now() + interval '1 hour' or p_start > now() + interval '60 days' then
    raise exception 'Horário fora do período de agendamento.';
  end if;

  select * into v_service from public.services where id = p_service_id;
  if not found or not (p_dentist_id = any (v_service.dentist_ids)) then
    raise exception 'Serviço ou profissional inválido.';
  end if;

  v_end := v_local + make_interval(mins => v_service.duration_min);
  if v_dow = 7
     or (v_dow = 6 and not (v_local >= '08:00' and v_end <= '12:00'))
     or (v_dow between 1 and 5 and not (
          (v_local >= '08:00' and v_end <= '12:00') or (v_local >= '13:00' and v_end <= '18:00')))
  then
    raise exception 'Fora do horário de atendimento.';
  end if;

  insert into public.patients (name, phone)
  values (trim(p_name), trim(p_phone))
  on conflict (phone_digits) do update set phone = excluded.phone
  returning id into v_patient_id;

  insert into public.appointments (patient_id, service_id, dentist_id, start_at, duration_min, status, source, notes)
  values (v_patient_id, v_service.id, p_dentist_id, p_start, v_service.duration_min, 'agendada', p_source, left(p_notes, 500))
  returning * into v_appt;

  update public.deals set stage = case when stage = 'lead' then 'avaliacao' else stage end, updated_at = now()
  where patient_id = v_patient_id and stage <> 'tratamento';
  if not found then
    insert into public.deals (patient_id, stage, title, source)
    values (v_patient_id, 'avaliacao', v_service.name, p_source);
  end if;

  return next v_appt;
end;
$$;

revoke execute on function public.book_appointment from public;
revoke execute on function public.busy_times from public;
grant execute on function public.book_appointment to anon, authenticated, service_role;
grant execute on function public.busy_times to anon, authenticated, service_role;
revoke execute on function public.is_staff from public, anon;
grant execute on function public.is_staff to authenticated;

-- ---------- Histórico das conversas do WhatsApp (só a Edge Function usa) ----------
create table public.wa_messages (
  id bigint generated always as identity primary key,
  wa_id text not null,
  role text not null check (role in ('user', 'assistant')),
  content jsonb not null,
  created_at timestamptz not null default now()
);
create index wa_messages_wa_id_created_idx on public.wa_messages (wa_id, created_at desc);
alter table public.wa_messages enable row level security;
create policy "equipe lê conversas" on public.wa_messages for select to authenticated using ((select public.is_staff()));
revoke all on public.wa_messages from anon;
grant select on public.wa_messages to authenticated;

-- ---------- Catálogo inicial ----------
insert into public.dentists (id, name, specialty) values
  ('helena', 'Dra. Helena Prado', 'Clínica geral e estética'),
  ('rafael', 'Dr. Rafael Moura', 'Implantes e endodontia');

insert into public.services (id, name, duration_min, dentist_ids) values
  ('avaliacao', 'Avaliação', 30, array['helena', 'rafael']),
  ('limpeza', 'Limpeza', 60, array['helena']),
  ('clareamento', 'Clareamento', 60, array['helena']),
  ('restauracao', 'Restauração', 60, array['helena', 'rafael']),
  ('canal', 'Tratamento de canal', 90, array['rafael']),
  ('implante', 'Implante', 60, array['rafael']);
