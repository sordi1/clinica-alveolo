"use client";

import { useSyncExternalStore } from "react";
import { buildSeed, newId } from "./seed";
import { isoDate } from "./dates";
import { serviceById } from "./clinic";
import { isSlotFree } from "./slots";
import { createSupabaseBackend, supabaseConfigured } from "./supabase";
import type { Appointment, DbState, Deal, Patient, Source, Stage } from "./types";

/**
 * Armazenamento do app.
 * - Modo demonstração (padrão): cada visitante tem uma cópia própria no navegador,
 *   recriada todo dia. Ninguém bagunça os dados de ninguém.
 * - Modo Supabase: com NEXT_PUBLIC_SUPABASE_URL e a chave publicável definidas,
 *   as mesmas operações vão para o Postgres (ver lib/supabase.ts e supabase/migrations).
 */

export type Mutation =
  | { type: "patient.upsert"; patient: Patient }
  | { type: "appointment.upsert"; appointment: Appointment }
  | { type: "deal.upsert"; deal: Deal }
  | { type: "deal.delete"; id: string };

export interface Backend {
  mode: "demo" | "supabase";
  load(): Promise<DbState>;
  apply(m: Mutation[]): Promise<void>;
  book?(input: BookingInput): Promise<BookingResult>;
}

export interface BookingInput {
  name: string;
  phone: string;
  serviceId: string;
  dentistId: string;
  start: string; // ISO
  source: Source;
  notes?: string;
}

export type BookingResult = { ok: true; appointment: Appointment; patient: Patient } | { ok: false; reason: string };

const KEY = "alveolo-demo-v1";
const channelName = "alveolo-demo";

function localBackend(): Backend {
  return {
    mode: "demo",
    async load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DbState;
          if (parsed.seededOn === isoDate(new Date())) return parsed;
        }
      } catch {
        /* armazenamento indisponível: segue só em memória */
      }
      return buildSeed();
    },
    async apply() {
      /* o estado inteiro é salvo em persist() */
    },
  };
}

type Listener = () => void;

class Store {
  state: DbState | null = null;
  error: string | null = null;
  backend: Backend | null = null;
  private listeners = new Set<Listener>();
  private channel: BroadcastChannel | null = null;
  private started = false;

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    this.start();
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.state;
  getServerSnapshot = () => null;

  private emit() {
    for (const l of this.listeners) l();
  }

  private start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    this.backend = supabaseConfigured() ? createSupabaseBackend() : localBackend();
    this.backend
      .load()
      .then((s) => {
        this.state = s;
        this.persist(false);
        this.emit();
      })
      .catch((e: unknown) => {
        this.error = e instanceof Error ? e.message : "Não foi possível carregar os dados.";
        this.emit();
      });

    if (this.backend.mode === "demo") {
      // outra aba (o chat no celular de demonstração, por exemplo) mudou os dados
      try {
        this.channel = new BroadcastChannel(channelName);
        this.channel.onmessage = (ev) => {
          this.state = ev.data as DbState;
          this.emit();
        };
      } catch {
        window.addEventListener("storage", (ev) => {
          if (ev.key === KEY && ev.newValue) {
            this.state = JSON.parse(ev.newValue);
            this.emit();
          }
        });
      }
    }
  }

  private persist(broadcast = true) {
    if (!this.state || this.backend?.mode !== "demo") return;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      /* sem armazenamento: tudo bem, a demo funciona em memória */
    }
    if (broadcast) this.channel?.postMessage(this.state);
  }

  private commit(next: DbState, mutations: Mutation[]) {
    const prev = this.state;
    this.state = next;
    this.persist();
    this.emit();
    this.backend?.apply(mutations).catch((e: unknown) => {
      // desfaz se o banco recusar
      this.state = prev;
      this.error = e instanceof Error ? e.message : "Não foi possível salvar.";
      this.emit();
    });
  }

  clearError() {
    this.error = null;
    this.emit();
  }

  reset() {
    if (this.backend?.mode !== "demo") return;
    this.state = buildSeed();
    this.persist();
    this.emit();
  }

  upsertPatient(p: Patient) {
    if (!this.state) return;
    const exists = this.state.patients.some((x) => x.id === p.id);
    const patients = exists ? this.state.patients.map((x) => (x.id === p.id ? p : x)) : [p, ...this.state.patients];
    this.commit({ ...this.state, patients }, [{ type: "patient.upsert", patient: p }]);
  }

  upsertAppointment(a: Appointment) {
    if (!this.state) return;
    const exists = this.state.appointments.some((x) => x.id === a.id);
    const appointments = exists ? this.state.appointments.map((x) => (x.id === a.id ? a : x)) : [...this.state.appointments, a];
    this.commit({ ...this.state, appointments }, [{ type: "appointment.upsert", appointment: a }]);
  }

  upsertDeal(d: Deal) {
    if (!this.state) return;
    const exists = this.state.deals.some((x) => x.id === d.id);
    const deals = exists ? this.state.deals.map((x) => (x.id === d.id ? d : x)) : [d, ...this.state.deals];
    this.commit({ ...this.state, deals }, [{ type: "deal.upsert", deal: d }]);
  }

  moveDeal(id: string, stage: Stage) {
    const d = this.state?.deals.find((x) => x.id === id);
    if (!d || d.stage === stage) return;
    this.upsertDeal({ ...d, stage, updatedAt: new Date().toISOString() });
  }

  deleteDeal(id: string) {
    if (!this.state) return;
    this.commit({ ...this.state, deals: this.state.deals.filter((d) => d.id !== id) }, [{ type: "deal.delete", id }]);
  }

  findPatientByPhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    return this.state?.patients.find((p) => p.phone.replace(/\D/g, "") === digits);
  }

  /** Marca uma consulta: acha ou cria o paciente, cria a consulta e põe o card no funil. */
  async book(input: BookingInput): Promise<BookingResult> {
    if (!this.state) return { ok: false, reason: "Os dados ainda estão carregando. Tente de novo em instantes." };
    const service = serviceById(input.serviceId);
    if (!service) return { ok: false, reason: "Serviço não encontrado." };
    if (!isSlotFree(new Date(input.start), input.serviceId, input.dentistId, this.state.appointments)) {
      return { ok: false, reason: "Esse horário acabou de ser ocupado. Escolha outro, por favor." };
    }

    if (this.backend?.book) {
      const res = await this.backend.book(input);
      if (res.ok) {
        this.state = await this.backend.load();
        this.emit();
      }
      return res;
    }

    const now = new Date().toISOString();
    let patient = this.findPatientByPhone(input.phone);
    const mutations: Mutation[] = [];
    if (!patient) {
      patient = { id: newId("pac"), name: input.name.trim(), phone: input.phone.trim(), createdAt: now };
      mutations.push({ type: "patient.upsert", patient });
    }
    const appointment: Appointment = {
      id: newId("ag"),
      patientId: patient.id,
      serviceId: service.id,
      dentistId: input.dentistId,
      start: input.start,
      durationMin: service.durationMin,
      status: "agendada",
      source: input.source,
      notes: input.notes,
    };
    mutations.push({ type: "appointment.upsert", appointment });

    const open = this.state.deals.find((d) => d.patientId === patient!.id && d.stage !== "tratamento");
    const deal: Deal = open
      ? { ...open, stage: open.stage === "lead" ? "avaliacao" : open.stage, updatedAt: now }
      : { id: newId("neg"), patientId: patient.id, stage: "avaliacao", title: service.name, source: input.source, updatedAt: now };
    mutations.push({ type: "deal.upsert", deal });

    const s = this.state;
    const patients = s.patients.some((p) => p.id === patient!.id) ? s.patients : [patient, ...s.patients];
    const deals = open ? s.deals.map((d) => (d.id === deal.id ? deal : d)) : [deal, ...s.deals];
    this.commit({ ...s, patients, appointments: [...s.appointments, appointment], deals }, mutations);
    return { ok: true, appointment, patient };
  }
}

export const store = new Store();

export function useDb() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

export function useStoreError() {
  return useSyncExternalStore(
    store.subscribe,
    () => store.error,
    () => null,
  );
}
