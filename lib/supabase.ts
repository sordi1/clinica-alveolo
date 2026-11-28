"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Backend, BookingInput, BookingResult, Mutation } from "./store";
import type { Appointment, DbState, Deal, Patient } from "./types";
import { addDays, isoDate } from "./dates";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = () => Boolean(URL && KEY);

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(URL!, KEY!);
  return client;
}

// ---- mapeamento banco (snake_case) <-> app (camelCase)

const toPatient = (r: any): Patient => ({
  id: r.id, name: r.name, phone: r.phone, email: r.email ?? undefined,
  birthDate: r.birth_date ?? undefined, notes: r.notes ?? undefined, createdAt: r.created_at,
});
const fromPatient = (p: Patient) => ({
  id: p.id, name: p.name, phone: p.phone, email: p.email ?? null,
  birth_date: p.birthDate ?? null, notes: p.notes ?? null, created_at: p.createdAt,
});
const toAppointment = (r: any): Appointment => ({
  id: r.id ?? `busy_${r.start_at}_${r.dentist_id}`, patientId: r.patient_id ?? "", serviceId: r.service_id ?? "",
  dentistId: r.dentist_id, start: r.start_at, durationMin: r.duration_min, status: r.status,
  source: r.source ?? "site", notes: r.notes ?? undefined,
});
const fromAppointment = (a: Appointment) => ({
  id: a.id, patient_id: a.patientId, service_id: a.serviceId, dentist_id: a.dentistId,
  start_at: a.start, duration_min: a.durationMin, status: a.status, source: a.source, notes: a.notes ?? null,
});
const toDeal = (r: any): Deal => ({
  id: r.id, patientId: r.patient_id, stage: r.stage, title: r.title, value: r.value ?? undefined,
  source: r.source, note: r.note ?? undefined, updatedAt: r.updated_at,
});
const fromDeal = (d: Deal) => ({
  id: d.id, patient_id: d.patientId, stage: d.stage, title: d.title, value: d.value ?? null,
  source: d.source, note: d.note ?? null, updated_at: d.updatedAt,
});

function check<T>(res: { data: T; error: { message: string } | null }) {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function createSupabaseBackend(): Backend {
  const sb = supabase();
  return {
    mode: "supabase",
    async load(): Promise<DbState> {
      const { data: session } = await sb.auth.getSession();
      const today = new Date();
      if (!session.session) {
        // visitante do site: só enxerga horários ocupados, sem dados de pacientes
        const busy = check(
          await sb.rpc("busy_times", { p_from: today.toISOString(), p_to: addDays(today, 30).toISOString() }),
        ) as any[];
        return { patients: [], deals: [], appointments: busy.map(toAppointment), seededOn: isoDate(today) };
      }
      const [patients, appointments, deals] = await Promise.all([
        sb.from("patients").select("*").order("created_at", { ascending: false }),
        sb.from("appointments").select("*").gte("start_at", addDays(today, -30).toISOString()),
        sb.from("deals").select("*").order("updated_at", { ascending: false }),
      ]);
      return {
        patients: (check(patients) as any[]).map(toPatient),
        appointments: (check(appointments) as any[]).map(toAppointment),
        deals: (check(deals) as any[]).map(toDeal),
        seededOn: isoDate(today),
      };
    },
    async apply(mutations: Mutation[]) {
      for (const m of mutations) {
        if (m.type === "patient.upsert") check(await sb.from("patients").upsert(fromPatient(m.patient)));
        if (m.type === "appointment.upsert") check(await sb.from("appointments").upsert(fromAppointment(m.appointment)));
        if (m.type === "deal.upsert") check(await sb.from("deals").upsert(fromDeal(m.deal)));
        if (m.type === "deal.delete") check(await sb.from("deals").delete().eq("id", m.id));
      }
    },
    async book(input: BookingInput): Promise<BookingResult> {
      const { data, error } = await sb.rpc("book_appointment", {
        p_name: input.name,
        p_phone: input.phone,
        p_service_id: input.serviceId,
        p_dentist_id: input.dentistId,
        p_start: input.start,
        p_source: input.source,
        p_notes: input.notes ?? null,
      });
      if (error) {
        const taken = /overlap|exclusion|conflict/i.test(error.message);
        return { ok: false, reason: taken ? "Esse horário acabou de ser ocupado. Escolha outro, por favor." : error.message };
      }
      const row = Array.isArray(data) ? data[0] : data;
      return {
        ok: true,
        appointment: toAppointment(row),
        patient: { id: row.patient_id, name: input.name, phone: input.phone, createdAt: new Date().toISOString() },
      };
    },
  };
}
