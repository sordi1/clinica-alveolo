# Clínica Alvéolo · sistema para clínica odontológica

Projeto demonstrativo com três partes ligadas entre si:

1. **Site da clínica** com agendamento online: o visitante escolhe atendimento, dia e horário livre.
2. **Painel da recepção**: visão do dia, agenda semanal por dentista, cadastro de pacientes e CRM em Kanban (lead → avaliação → orçamento → tratamento).
3. **Atendimento com IA no WhatsApp**: responde dúvidas e marca a consulta direto na agenda. Na demonstração, roda numa tela que imita o WhatsApp. Em produção, responde no número real da clínica pela API oficial da Meta.

A clínica, os dentistas e os pacientes são fictícios.

**Stack:** Next.js 15 (App Router) · TypeScript · Supabase (Postgres, RLS, Edge Functions) · Claude (Anthropic) com uso de ferramentas · WhatsApp Cloud API.

---

## Rodar no computador

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Sem nenhuma configuração, tudo funciona em **modo demonstração**:

- cada visitante recebe uma cópia própria dos dados no navegador, recriada todo dia (ninguém bagunça a demo de ninguém);
- o chat responde por regras (dúvidas frequentes + roteiro completo de agendamento);
- a consulta marcada no chat ou no site aparece na hora no painel, até em outra aba.

## Ligar a IA no chat do site

Crie `.env.local` com:

```
ANTHROPIC_API_KEY=sk-ant-...
```

O navegador conversa com `/api/chat`, que só repassa a conversa ao Claude (a chave fica no servidor). Quando o Claude pede uma ferramenta (`listar_horarios` ou `marcar_consulta`), quem executa é o navegador, sobre os dados daquele visitante. Assim a IA funciona na demo pública sem precisar de banco.

Sem a chave, ou se a API falhar, o chat cai sozinho no modo por regras. O selo no topo do chat mostra qual modo está ativo.

A rota tem limite simples por IP (60 pedidos a cada 10 min) e corta conversas longas. Para uma demo aberta ao público, defina também um limite de gasto no console da Anthropic.

## Publicar na Vercel (link para o portfólio)

1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project**, escolha o repositório e clique em **Deploy**.
3. (Opcional) Em **Settings → Environment Variables**, adicione `ANTHROPIC_API_KEY` e faça um novo deploy.

O link `seuprojeto.vercel.app` é o que vai no 99Freelas. Vale mostrar as três entradas:
`/` (site), `/painel/` (painel) e `/whatsapp/` (chat com dicas do que testar).

## Usar com Supabase (cliente real)

1. Crie o projeto no Supabase e rode a migração:
   ```bash
   supabase link --project-ref <ref>
   supabase db push
   ```
   Ela cria as tabelas, as regras de acesso (RLS) e duas funções públicas:
   - `busy_times`: horários ocupados, **sem dado de paciente**, para o site montar a agenda;
   - `book_appointment`: valida expediente, serviço x dentista e antecedência, cria/acha o paciente pelo telefone, cria a consulta e o card no funil.

   Dois horários sobrepostos para o mesmo dentista são barrados pelo próprio banco (restrição de exclusão).
2. No `.env.local`/Vercel:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
3. Cadastre a equipe: crie o usuário em **Authentication** e depois
   ```sql
   insert into public.clinic_staff (user_id, name) values ('<uuid do usuário>', 'Recepção');
   ```
   O painel pede login por link mágico no e-mail. Quem não está em `clinic_staff` não vê nada, mesmo logado.

Com o Supabase ligado, a barra de demonstração e o botão "Restaurar dados" somem.

## WhatsApp de verdade

A Edge Function `supabase/functions/whatsapp` recebe as mensagens da Meta, conversa com o Claude, consulta e marca no banco e responde no WhatsApp. O histórico de cada conversa fica em `wa_messages`.

1. No Meta for Developers, crie um app do tipo Business com o produto **WhatsApp** e pegue o *Phone number ID* e um token permanente.
2. Configure os segredos e publique:
   ```bash
   supabase secrets set ANTHROPIC_API_KEY=... WHATSAPP_TOKEN=... \
     WHATSAPP_PHONE_NUMBER_ID=... WHATSAPP_VERIFY_TOKEN=<invente um> WHATSAPP_APP_SECRET=...
   supabase functions deploy whatsapp --no-verify-jwt
   ```
3. Na Meta, em **Webhooks**, use a URL `https://<ref>.supabase.co/functions/v1/whatsapp`, o mesmo `WHATSAPP_VERIFY_TOKEN` e assine o campo `messages`.

A função confere a assinatura `X-Hub-Signature-256` de cada chamada, ignora reenvios da mesma mensagem e responde 200 na hora, terminando o trabalho em segundo plano.

### Lembrete da véspera

`supabase/functions/reminders` manda o lembrete das consultas do dia seguinte. Fora da janela de 24 h, o WhatsApp só aceita **modelo aprovado**: crie na Meta o modelo `lembrete_consulta` (pt_BR) com três variáveis (nome, serviço, hora), como descrito no topo do arquivo.

```bash
supabase secrets set REMINDERS_SECRET=<invente um>
supabase functions deploy reminders --no-verify-jwt
```

Agende para todo dia às 18h de Brasília (21h UTC) com `pg_cron` + `pg_net`:

```sql
select cron.schedule('lembretes', '0 21 * * *', $$
  select net.http_post(
    url := 'https://<ref>.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('x-reminders-secret', '<REMINDERS_SECRET>')
  );
$$);
```

## Adaptar para outro cliente

Os dados da clínica (nome, endereço, horários, convênios, dentistas, serviços e duração) ficam em um só lugar: `supabase/functions/_shared/clinic-data.ts`. Esse arquivo é usado pelo site, pelo painel, pelo prompt da IA e pelas Edge Functions. Ao mudar serviços ou dentistas, atualize também o `insert` no fim da migração.

O prompt e as ferramentas da assistente estão em `supabase/functions/_shared/agent-spec.ts`.

## Estrutura

```
app/                  páginas: site (/), painel (/painel), chat (/whatsapp), API do chat
components/           agendamento, chat, painel (hoje, agenda, pacientes, funil)
lib/                  dados (store), horários livres, datas, cliente Supabase
lib/bot/              chat: regras, ferramentas no navegador, laço com o Claude
styles/               tokens do tema (Hallmark "Dose"), site, painel, chat
supabase/migrations/  schema, RLS e funções
supabase/functions/   whatsapp, reminders e o código compartilhado
```

## O que foi testado

- Fluxo completo no navegador: dúvidas no chat → agendamento pelo chat → consulta aparece na agenda, no funil e no cadastro; agendamento pelo site; mover cartão no funil; telas no celular sem estouro horizontal.
- Laço da IA com respostas simuladas do Claude: listar horários → marcar → consulta salva com origem WhatsApp.
- Migração num Postgres real (PGlite): bloqueio de horário duplicado, domingo, almoço, serviço x dentista, origem forjada, visitante sem acesso a pacientes, equipe com acesso e usuário de fora sem acesso.
- Edge Functions checadas com `deno check`.

O webhook real do WhatsApp e o lembrete dependem das suas credenciais da Meta e ainda não foram executados contra a API da Meta.

## Fotos

As fotos do site são do Unsplash (licença gratuita, uso comercial permitido) e ficam listadas em `lib/photos.ts`. Para um cliente real, troque pelos arquivos da clínica, principalmente os retratos da equipe.
