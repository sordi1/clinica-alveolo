export type Stage = "lead" | "avaliacao" | "orcamento" | "tratamento";
export type AppointmentStatus = "agendada" | "confirmada" | "concluida" | "faltou" | "cancelada";
export type Source = "site" | "whatsapp" | "painel" | "indicacao" | "instagram";

export interface Patient {
  id: string;
  name: string;
  phone: string;
  email?: string;
  birthDate?: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string; // ISO
}

export interface Appointment {
  id: string;
  patientId: string;
  serviceId: string;
  dentistId: string;
  start: string; // ISO
  durationMin: number;
  status: AppointmentStatus;
  source: Source;
  notes?: string;
}

export interface Deal {
  id: string;
  patientId: string;
  stage: Stage;
  title: string;
  value?: number; // R$, só a partir do orçamento
  source: Source;
  note?: string;
  updatedAt: string; // ISO
}

export interface Dentist {
  id: string;
  name: string;
  short: string;
  specialty: string;
  tint: string; // variável CSS da faixa de plástico
}

export interface Service {
  id: string;
  name: string;
  durationMin: number;
  description: string;
  dentistIds: string[];
}

export interface DbState {
  patients: Patient[];
  appointments: Appointment[];
  deals: Deal[];
  seededOn: string; // YYYY-MM-DD
}
