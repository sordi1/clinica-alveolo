// Dados da clínica compartilhados entre o app (Next.js) e as Edge Functions (Deno).
// Sem imports, para rodar nos dois ambientes.

export interface DentistData { id: string; name: string; short: string; specialty: string; tint: string }
export interface ServiceData { id: string; name: string; durationMin: number; description: string; dentistIds: string[] }

/** Clínica fictícia, criada para demonstração. Troque estes dados pelos do cliente. */
export const CLINIC = {
  name: "Clínica Alvéolo",
  tagline: "Odontologia",
  address: "Rua das Palmeiras, 120, sala 4, Centro",
  city: "Jaraguá do Sul, SC",
  phoneDisplay: "(47) 3000-0000",
  whatsappDisplay: "(47) 90000-0000",
  hours: [
    { days: "Segunda a sexta", time: "08:00 às 18:00" },
    { days: "Sábado", time: "08:00 às 12:00" },
  ],
  insurance: ["Particular", "OdontoPrev", "Amil Dental", "Bradesco Dental"],
};

export const DENTISTS: DentistData[] = [
  { id: "helena", name: "Dra. Helena Prado", short: "Dra. Helena", specialty: "Clínica geral e estética", tint: "var(--p-thu)" },
  { id: "rafael", name: "Dr. Rafael Moura", short: "Dr. Rafael", specialty: "Implantes e endodontia", tint: "var(--p-fri)" },
];

export const SERVICES: ServiceData[] = [
  { id: "avaliacao", name: "Avaliação", durationMin: 30, description: "Primeira consulta, com exame e plano de tratamento.", dentistIds: ["helena", "rafael"] },
  { id: "limpeza", name: "Limpeza", durationMin: 60, description: "Profilaxia, remoção de tártaro e orientação de escovação.", dentistIds: ["helena"] },
  { id: "clareamento", name: "Clareamento", durationMin: 60, description: "Clareamento em consultório, com moldeira para casa.", dentistIds: ["helena"] },
  { id: "restauracao", name: "Restauração", durationMin: 60, description: "Tratamento de cárie com resina na cor do dente.", dentistIds: ["helena", "rafael"] },
  { id: "canal", name: "Tratamento de canal", durationMin: 90, description: "Endodontia para dentes com dor ou infecção.", dentistIds: ["rafael"] },
  { id: "implante", name: "Implante", durationMin: 60, description: "Consulta de planejamento do implante, com tomografia.", dentistIds: ["rafael"] },
];

/** Expediente por dia da semana (0 = domingo). Intervalos em minutos desde 00:00. */
export const OPENING: Record<number, [number, number][]> = {
  0: [],
  1: [[8 * 60, 12 * 60], [13 * 60, 18 * 60]],
  2: [[8 * 60, 12 * 60], [13 * 60, 18 * 60]],
  3: [[8 * 60, 12 * 60], [13 * 60, 18 * 60]],
  4: [[8 * 60, 12 * 60], [13 * 60, 18 * 60]],
  5: [[8 * 60, 12 * 60], [13 * 60, 18 * 60]],
  6: [[8 * 60, 12 * 60]],
};

export const SLOT_STEP = 30;

