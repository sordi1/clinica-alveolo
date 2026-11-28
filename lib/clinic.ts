import type { Stage, AppointmentStatus, Source } from "./types";
import { DENTISTS, SERVICES } from "@/supabase/functions/_shared/clinic-data";

export { CLINIC, DENTISTS, SERVICES, OPENING, SLOT_STEP } from "@/supabase/functions/_shared/clinic-data";

export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: "lead", label: "Lead", hint: "Pediu informação, ainda sem consulta" },
  { id: "avaliacao", label: "Avaliação", hint: "Avaliação marcada ou feita" },
  { id: "orcamento", label: "Orçamento", hint: "Plano enviado, aguardando resposta" },
  { id: "tratamento", label: "Tratamento", hint: "Aceitou e está em tratamento" },
];

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  concluida: "Concluída",
  faltou: "Faltou",
  cancelada: "Cancelada",
};

export const SOURCE_LABEL: Record<Source, string> = {
  site: "Site",
  whatsapp: "WhatsApp",
  painel: "Recepção",
  indicacao: "Indicação",
  instagram: "Instagram",
};

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id);
export const dentistById = (id: string) => DENTISTS.find((d) => d.id === id);
