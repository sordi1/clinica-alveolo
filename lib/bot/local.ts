"use client";

import { CLINIC, SERVICES, dentistById, serviceById } from "../clinic";
import { addDays, fmtTime, isoDate, relativeDay, sameDay, startOfDay } from "../dates";
import { freeSlotsForDay, nextFreeSlots, type Slot } from "../slots";
import { store } from "../store";

/**
 * Atendente por regras, usada quando não há chave de API configurada.
 * Cobre o roteiro principal (dúvidas + agendamento) para a demonstração funcionar sempre.
 */

export interface Option {
  label: string;
  value: string;
}

export interface BotReply {
  text: string;
  options?: Option[];
  booked?: { appointmentId: string };
}

export interface LocalState {
  step: "idle" | "service" | "slot" | "name" | "confirm";
  serviceId?: string;
  offered?: { start: string; dentistId: string }[];
  chosen?: { start: string; dentistId: string };
  name?: string;
}

export const initialLocalState: LocalState = { step: "idle" };

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(w));

const MENU: Option[] = [
  { label: "Marcar consulta", value: "quero marcar uma consulta" },
  { label: "Horários e endereço", value: "qual o horario e endereco" },
  { label: "Convênios", value: "quais convenios voces atendem" },
];

function detectService(t: string): string | undefined {
  if (has(t, "avalia", "consulta de rotina", "check", "primeira consulta")) return "avaliacao";
  if (has(t, "limpeza", "tartaro", "profilaxia")) return "limpeza";
  if (has(t, "clarea", "branque", "dente amarel")) return "clareamento";
  if (has(t, "restaura", "obtura", "carie", "buraco")) return "restauracao";
  if (has(t, "canal", "endodon")) return "canal";
  if (has(t, "implante", "perdi um dente", "dente faltando")) return "implante";
  return undefined;
}

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

function detectDay(t: string, now: Date): Date | undefined {
  const today = startOfDay(now);
  if (has(t, "depois de amanha")) return addDays(today, 2);
  if (has(t, "amanha")) return addDays(today, 1);
  if (/\bhoje\b/.test(t)) return today;
  const m = t.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (m) {
    const d = new Date(today.getFullYear(), Number(m[2]) - 1, Number(m[1]));
    if (d < today) d.setFullYear(d.getFullYear() + 1);
    return d;
  }
  const dia = t.match(/\bdia (\d{1,2})\b/);
  if (dia) {
    const d = new Date(today.getFullYear(), today.getMonth(), Number(dia[1]));
    if (d < today) d.setMonth(d.getMonth() + 1);
    return d;
  }
  for (let i = 0; i < 7; i++) {
    if (new RegExp(`\\b${WEEKDAYS[i]}`).test(t)) {
      return addDays(today, (i - today.getDay() + 7) % 7);
    }
  }
  return undefined;
}

function detectPeriod(t: string): "manha" | "tarde" | undefined {
  if (has(t, "manha", "cedo")) return "manha";
  if (has(t, "tarde", "depois do almoco", "fim do dia")) return "tarde";
  return undefined;
}

function detectTime(t: string): number | undefined {
  const m = t.match(/\b(\d{1,2})(?:[:h](\d{2})?)\s*(?:h|horas?)?\b/);
  if (!m || (!t.includes(":") && !t.includes("h"))) return undefined;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h < 7 || h > 19 || min > 59) return undefined;
  return h * 60 + min;
}

const slotLabel = (s: Slot) => `${relativeDay(s.start)}, ${fmtTime.format(s.start)}`;

function offer(state: LocalState, slots: Slot[], intro: string): [BotReply[], LocalState] {
  const service = serviceById(state.serviceId!)!;
  if (!slots.length) {
    return [
      [{ text: `Não achei horário livre de ${service.name.toLowerCase()} nesse dia. Quer ver os próximos disponíveis?`, options: [{ label: "Ver próximos horários", value: "proximos horarios" }] }],
      { ...state, step: "slot", offered: [] },
    ];
  }
  const pick = slots.slice(0, 4);
  return [
    [
      {
        text: intro,
        options: [
          ...pick.map((s) => ({ label: slotLabel(s), value: `slot:${s.start.toISOString()}|${s.dentistId}` })),
          { label: "Outro dia", value: "outro dia" },
        ],
      },
    ],
    { ...state, step: "slot", offered: pick.map((s) => ({ start: s.start.toISOString(), dentistId: s.dentistId })) },
  ];
}

function askName(state: LocalState): [BotReply[], LocalState] {
  const c = state.chosen!;
  const d = new Date(c.start);
  return [
    [{ text: `Ótimo, ${relativeDay(d)} às ${fmtTime.format(d)} com ${dentistById(c.dentistId)?.short}. Qual o seu nome completo?` }],
    { ...state, step: "name" },
  ];
}

export async function localReply(input: string, state: LocalState, ctx: { phone: string; now?: Date }): Promise<[BotReply[], LocalState]> {
  const now = ctx.now ?? new Date();
  const t = norm(input);
  const db = store.state;
  const busy = db?.appointments ?? [];

  // ---- respostas que dependem do passo atual
  if (state.step === "slot" && t.startsWith("slot:")) {
    const [start, dentistId] = input.slice(5).split("|");
    return askName({ ...state, chosen: { start, dentistId } });
  }

  if (state.step === "slot" && state.offered?.length) {
    const time = detectTime(t);
    const day = detectDay(t, now);
    const idx = t.match(/^(\d)$/);
    let chosen: { start: string; dentistId: string } | undefined;
    if (idx) chosen = state.offered[Number(idx[1]) - 1];
    if (!chosen && time !== undefined) {
      chosen = state.offered.find((o) => {
        const d = new Date(o.start);
        return d.getHours() * 60 + d.getMinutes() === time && (!day || sameDay(d, day));
      });
      if (!chosen && day) {
        const slot = freeSlotsForDay(day, state.serviceId!, busy, now).find((s) => s.start.getHours() * 60 + s.start.getMinutes() === time);
        if (slot) chosen = { start: slot.start.toISOString(), dentistId: slot.dentistId };
      }
    }
    if (chosen) return askName({ ...state, chosen });
  }

  if (state.step === "name" && !detectService(t) && /[a-z]{2,}/.test(t) && !has(t, "cancel", "voltar", "outro")) {
    const name = input.trim().replace(/\s+/g, " ").split(" ").map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(" ");
    const c = state.chosen!;
    const d = new Date(c.start);
    const service = serviceById(state.serviceId!)!;
    return [
      [
        {
          text: `Confere pra mim, ${name.split(" ")[0]}:\n${service.name}\n${relativeDay(d)} às ${fmtTime.format(d)}\n${dentistById(c.dentistId)?.name}\n\nPosso confirmar?`,
          options: [
            { label: "Confirmar", value: "confirmar" },
            { label: "Trocar horário", value: "trocar horario" },
          ],
        },
      ],
      { ...state, step: "confirm", name },
    ];
  }

  if (state.step === "confirm" && has(t, "confirm", "sim", "pode", "isso", "ok", "fechado", "certo")) {
    const c = state.chosen!;
    const res = await store.book({
      name: state.name!,
      phone: ctx.phone,
      serviceId: state.serviceId!,
      dentistId: c.dentistId,
      start: c.start,
      source: "whatsapp",
    });
    if (!res.ok) {
      const slots = nextFreeSlots(state.serviceId!, store.state?.appointments ?? [], 4, 2, now);
      return offer({ ...state, chosen: undefined }, slots, `${res.reason} Estes ainda estão livres:`);
    }
    const d = new Date(res.appointment.start);
    return [
      [
        {
          text: `Consulta marcada ✅\n${serviceById(state.serviceId!)?.name} ${relativeDay(d)} às ${fmtTime.format(d)}, na ${CLINIC.address}.\n\nUm dia antes eu mando um lembrete por aqui. Se precisar remarcar, é só chamar.`,
          booked: { appointmentId: res.appointment.id },
        },
      ],
      initialLocalState,
    ];
  }

  if ((state.step === "slot" || state.step === "confirm") && has(t, "outro dia", "trocar", "proximos", "outros horarios", "outro horario")) {
    const day = detectDay(t, now);
    const slots = day ? freeSlotsForDay(day, state.serviceId!, busy, now) : nextFreeSlots(state.serviceId!, busy, 4, 1, addDays(now, state.offered?.length ? 1 : 0));
    return offer(state, slots, "Tenho estes horários:");
  }

  // ---- intenções gerais
  const service = detectService(t);
  const wantsBooking = has(t, "marcar", "agendar", "agenda", "horario disponivel", "horarios disponiveis", "vaga", "encaixe", "consulta");
  const urgent = has(t, "dor", "doendo", "doi", "inchad", "inchou", "sangr", "quebrou", "quebrei", "urgen", "emergen", "lateja");

  if (urgent) {
    const svc = state.serviceId ?? "avaliacao";
    const first = nextFreeSlots(svc, busy, 3, 1, now);
    const [msgs, st] = offer({ ...state, serviceId: svc }, first, "Sinto muito que você está com dor. Vamos te ver o quanto antes. Os primeiros horários livres são:");
    return [[...msgs, { text: "Se a dor vier com febre ou inchaço que piora rápido, procure um pronto-atendimento sem esperar." }], st];
  }

  if (service && (wantsBooking || state.step === "service" || state.step === "slot")) {
    const day = detectDay(t, now);
    const period = detectPeriod(t);
    let slots = day ? freeSlotsForDay(day, service, busy, now) : nextFreeSlots(service, busy, 6, 2, now);
    if (period) slots = slots.filter((s) => (period === "manha" ? s.start.getHours() < 12 : s.start.getHours() >= 12));
    return offer({ ...state, serviceId: service }, slots, `Perfeito. Para ${serviceById(service)!.name.toLowerCase()}, tenho estes horários:`);
  }

  if (wantsBooking || (state.step === "slot" && (detectDay(t, now) || detectPeriod(t)))) {
    if (state.serviceId) {
      const day = detectDay(t, now);
      const period = detectPeriod(t);
      let slots = day ? freeSlotsForDay(day, state.serviceId, busy, now) : nextFreeSlots(state.serviceId, busy, 6, 2, now);
      if (period) slots = slots.filter((s) => (period === "manha" ? s.start.getHours() < 12 : s.start.getHours() >= 12));
      return offer(state, slots, "Tenho estes horários:");
    }
    return [
      [
        {
          text: "Claro! Qual atendimento você procura? Se não tiver certeza, a avaliação é o melhor começo e não tem custo.",
          options: SERVICES.slice(0, 5).map((s) => ({ label: s.name, value: `marcar ${s.name.toLowerCase()}` })),
        },
      ],
      { ...state, step: "service" },
    ];
  }

  if (has(t, "convenio", "plano", "odontoprev", "amil", "bradesco", "sulamerica", "unimed")) {
    return [[{ text: `Atendemos ${CLINIC.insurance.filter((i) => i !== "Particular").join(", ")} e também particular. Quer que eu veja um horário de avaliação?`, options: [{ label: "Ver horários", value: "quero marcar uma avaliacao" }] }], state];
  }

  if (has(t, "preco", "valor", "quanto custa", "quanto fica", "custa", "parcel", "orcamento")) {
    return [[{ text: "A primeira avaliação não tem custo. O valor do tratamento depende do caso, então a dentista passa o orçamento depois de examinar, com opção de parcelamento.", options: [{ label: "Marcar avaliação", value: "quero marcar uma avaliacao" }] }], state];
  }

  if (has(t, "endereco", "onde fica", "onde voces", "localiza", "como chego", "estaciona")) {
    return [[{ text: `Ficamos na ${CLINIC.address}, ${CLINIC.city}. Atendemos ${CLINIC.hours.map((h) => `${h.days.toLowerCase()} das ${h.time.replace(" às ", " às ")}`).join(" e ")}.` }], state];
  }

  if (has(t, "horario", "que horas", "abre", "fecha", "funciona", "atende sabado", "sabado", "domingo")) {
    return [[{ text: `Atendemos ${CLINIC.hours.map((h) => `${h.days.toLowerCase()} das ${h.time}`).join(" e ")}. Domingo fechado. Ficamos na ${CLINIC.address}.`, options: [{ label: "Marcar consulta", value: "quero marcar uma consulta" }] }], state];
  }

  if (service) {
    const s = serviceById(service)!;
    return [[{ text: `${s.name}: ${s.description} Quer ver os horários livres?`, options: [{ label: "Ver horários", value: `marcar ${s.name.toLowerCase()}` }] }], { ...state, serviceId: service }];
  }

  if (has(t, "cancel", "desmarc", "remarc")) {
    return [[{ text: "Tudo bem. Vou avisar a recepção para remarcar com você por aqui. Se quiser, já te mostro novos horários.", options: [{ label: "Ver horários", value: "quero marcar uma consulta" }] }], state];
  }

  if (has(t, "atendente", "humano", "pessoa", "recepcao", "falar com alguem")) {
    return [[{ text: "Claro. A recepção responde por aqui em horário comercial. Enquanto isso, posso ajudar a marcar ou tirar alguma dúvida." }], state];
  }

  if (has(t, "obrigad", "valeu", "agradec")) {
    return [[{ text: "Imagina! Qualquer coisa é só chamar. 😊" }], initialLocalState];
  }

  if (has(t, "oi", "ola", "bom dia", "boa tarde", "boa noite", "tudo bem", "e ai") || t.length < 3) {
    return [[{ text: `Olá! Aqui é a recepção da ${CLINIC.name}. Como posso ajudar?`, options: MENU }], initialLocalState];
  }

  return [[{ text: "Não entendi bem, desculpe. Posso marcar uma consulta, passar horários e endereço ou falar dos convênios.", options: MENU }], state];
}

export function greeting(): BotReply {
  return { text: `Olá! Aqui é a recepção da ${CLINIC.name} 🦷\nPosso marcar sua consulta, tirar dúvidas sobre tratamentos ou passar endereço e horários.`, options: MENU };
}

export { isoDate };
