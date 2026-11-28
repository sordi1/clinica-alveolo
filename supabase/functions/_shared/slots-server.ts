// Cálculo de horários livres no servidor (Deno roda em UTC; a clínica fica em America/Sao_Paulo, UTC-3 fixo).
import { OPENING, SERVICES, SLOT_STEP } from "./clinic-data.ts";

const OFFSET_H = 3; // Brasil sem horário de verão desde 2019

export interface Busy { start_at: string; duration_min: number; dentist_id: string }
export interface FreeSlot { inicio: string; dentista: string; local: { data: string; hora: string; diaSemana: number } }

/** Data local (AAAA-MM-DD) de agora em São Paulo. */
export function todayLocal(now = new Date()) {
  const d = new Date(now.getTime() - OFFSET_H * 3600_000);
  return d.toISOString().slice(0, 10);
}

function localToUtc(dateIso: string, minutes: number) {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, Math.floor(minutes / 60) + OFFSET_H, minutes % 60));
}

function addDaysIso(dateIso: string, n: number) {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function weekday(dateIso: string) {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function freeSlotsForDate(dateIso: string, serviceId: string, busy: Busy[], now = new Date()): FreeSlot[] {
  const service = SERVICES.find((s) => s.id === serviceId);
  if (!service) return [];
  const wd = weekday(dateIso);
  const out: FreeSlot[] = [];
  for (const [open, close] of OPENING[wd] ?? []) {
    for (let m = open; m + service.durationMin <= close; m += SLOT_STEP) {
      const start = localToUtc(dateIso, m);
      if (start.getTime() < now.getTime() + 3600_000) continue;
      const s = start.getTime();
      const e = s + service.durationMin * 60_000;
      const dentist = service.dentistIds.find((id) =>
        busy.every((b) => {
          if (b.dentist_id !== id) return true;
          const bs = new Date(b.start_at).getTime();
          return !(s < bs + b.duration_min * 60_000 && bs < e);
        }),
      );
      if (dentist) {
        out.push({
          inicio: start.toISOString(),
          dentista: dentist,
          local: { data: dateIso, hora: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, diaSemana: wd },
        });
      }
    }
  }
  return out;
}

export function nextFreeSlots(serviceId: string, busy: Busy[], limit = 8, perDay = 3, now = new Date()) {
  const out: FreeSlot[] = [];
  const today = todayLocal(now);
  for (let i = 0; i < 21 && out.length < limit; i++) {
    const day = freeSlotsForDate(addDaysIso(today, i), serviceId, busy, now);
    const step = Math.max(1, Math.floor(day.length / perDay));
    out.push(...day.filter((_, k) => k % step === 0).slice(0, perDay));
  }
  return out.slice(0, limit);
}

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export function describe(slot: FreeSlot, dentistName: string) {
  const [, m, d] = slot.local.data.split("-");
  return `${DIAS[slot.local.diaSemana]} ${d}/${m} às ${slot.local.hora} com ${dentistName}`;
}
