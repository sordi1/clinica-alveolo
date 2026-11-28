import { OPENING, SLOT_STEP, SERVICES, serviceById } from "./clinic";
import { addDays, at, startOfDay } from "./dates";
import type { Appointment } from "./types";

export interface Slot {
  start: Date;
  dentistId: string;
}

type Busy = Pick<Appointment, "start" | "durationMin" | "dentistId" | "status">;

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

/** Horários livres de um dia para um serviço, já escolhendo o dentista disponível. */
export function freeSlotsForDay(day: Date, serviceId: string, busy: Busy[], now = new Date()): Slot[] {
  const service = serviceById(serviceId) ?? SERVICES[0];
  const ranges = OPENING[day.getDay()] ?? [];
  const active = busy.filter((b) => b.status !== "cancelada");
  const out: Slot[] = [];
  const minLead = now.getTime() + 60 * 60 * 1000; // pelo menos 1 h de antecedência

  for (const [open, close] of ranges) {
    for (let m = open; m + service.durationMin <= close; m += SLOT_STEP) {
      const start = at(day, m);
      if (start.getTime() < minLead) continue;
      const s = start.getTime();
      const e = s + service.durationMin * 60000;
      const dentist = service.dentistIds.find((dId) =>
        active.every((b) => {
          if (b.dentistId !== dId) return true;
          const bs = new Date(b.start).getTime();
          return !overlaps(s, e, bs, bs + b.durationMin * 60000);
        }),
      );
      if (dentist) out.push({ start, dentistId: dentist });
    }
  }
  return out;
}

/** Próximos horários livres a partir de hoje, no máximo `limit`, espalhados por dias. */
export function nextFreeSlots(serviceId: string, busy: Busy[], limit = 6, perDay = 2, from = new Date()): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < 21 && out.length < limit; i++) {
    const day = addDays(startOfDay(from), i);
    const slots = freeSlotsForDay(day, serviceId, busy, from);
    if (!slots.length) continue;
    // um de manhã e um à tarde quando der
    const morning = slots.find((s) => s.start.getHours() < 12);
    const afternoon = slots.find((s) => s.start.getHours() >= 13);
    const picks = [morning, afternoon].filter(Boolean) as Slot[];
    for (const p of (picks.length ? picks : slots).slice(0, perDay)) {
      if (out.length < limit) out.push(p);
    }
  }
  return out;
}

export function isSlotFree(start: Date, serviceId: string, dentistId: string, busy: Busy[]) {
  const service = serviceById(serviceId);
  if (!service) return false;
  const s = start.getTime();
  const e = s + service.durationMin * 60000;
  const m = start.getHours() * 60 + start.getMinutes();
  const inOpening = (OPENING[start.getDay()] ?? []).some(([o, c]) => m >= o && m + service.durationMin <= c);
  if (!inOpening) return false;
  return busy
    .filter((b) => b.status !== "cancelada" && b.dentistId === dentistId)
    .every((b) => {
      const bs = new Date(b.start).getTime();
      return !overlaps(s, e, bs, bs + b.durationMin * 60000);
    });
}
