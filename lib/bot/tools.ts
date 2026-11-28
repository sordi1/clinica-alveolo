"use client";

import { store } from "../store";
import { nextFreeSlots, freeSlotsForDay, type Slot } from "../slots";
import { dentistById, serviceById } from "../clinic";
import { fmtTime, parseIsoDate, relativeDay } from "../dates";

/** Executa no navegador as ferramentas que o Claude pede, sobre os dados da demonstração (ou do Supabase). */
export async function runTool(name: string, input: Record<string, unknown>, ctx: { phone: string }) {
  const db = store.state;
  if (!db) return { error: "Dados ainda carregando." };

  if (name === "listar_horarios") {
    const servico = String(input.servico ?? "avaliacao");
    if (!serviceById(servico)) return { error: "Serviço inválido." };
    let slots: Slot[];
    if (typeof input.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.data)) {
      slots = freeSlotsForDay(parseIsoDate(input.data), servico, db.appointments);
    } else {
      slots = nextFreeSlots(servico, db.appointments, 8, 3);
    }
    if (input.periodo === "manha") slots = slots.filter((s) => s.start.getHours() < 12);
    if (input.periodo === "tarde") slots = slots.filter((s) => s.start.getHours() >= 12);
    return {
      servico,
      horarios: slots.slice(0, 8).map((s) => ({
        inicio: s.start.toISOString(),
        dentista: s.dentistId,
        descricao: `${relativeDay(s.start)} às ${fmtTime.format(s.start)} com ${dentistById(s.dentistId)?.short}`,
      })),
      observacao: slots.length ? undefined : "Sem horários livres nesse dia. Ofereça outro dia.",
    };
  }

  if (name === "marcar_consulta") {
    const res = await store.book({
      name: String(input.nome ?? ""),
      phone: String(input.telefone || ctx.phone),
      serviceId: String(input.servico ?? ""),
      dentistId: String(input.dentista ?? ""),
      start: String(input.inicio ?? ""),
      source: "whatsapp",
      notes: input.observacao ? String(input.observacao) : undefined,
    });
    if (!res.ok) return { ok: false, erro: res.reason };
    const d = new Date(res.appointment.start);
    return {
      ok: true,
      resumo: `${serviceById(res.appointment.serviceId)?.name}, ${relativeDay(d)} às ${fmtTime.format(d)} com ${dentistById(res.appointment.dentistId)?.name}`,
      appointmentId: res.appointment.id,
    };
  }

  return { error: `Ferramenta desconhecida: ${name}` };
}
