import { addDays, at, isoDate, startOfDay } from "./dates";
import { OPENING, serviceById } from "./clinic";
import type { Appointment, DbState, Deal, Patient, Stage, AppointmentStatus, Source } from "./types";

/** Pacientes fictícios. Os dados são recriados todo dia, relativos à data de hoje. */
const PEOPLE: [string, string, string?][] = [
  ["Mariana Costa", "(47) 99812-4410", "mariana.costa@exemplo.com"],
  ["João Pedro Almeida", "(47) 99654-2087"],
  ["Luciana Ferreira", "(47) 98877-3301", "lu.ferreira@exemplo.com"],
  ["Carlos Eduardo Lima", "(47) 99123-7765"],
  ["Beatriz Santos", "(47) 98456-1209", "bia.santos@exemplo.com"],
  ["Rafaela Oliveira", "(47) 99231-5540"],
  ["Thiago Martins", "(47) 98712-0098", "thiago.m@exemplo.com"],
  ["Ana Clara Souza", "(47) 99987-6612"],
  ["Paulo Henrique Rocha", "(47) 98345-2276"],
  ["Fernanda Ribeiro", "(47) 99076-4431", "fe.ribeiro@exemplo.com"],
  ["Gustavo Pereira", "(47) 98611-9087"],
  ["Camila Nunes", "(47) 99540-3318"],
  ["Ricardo Gomes", "(47) 98205-7741"],
  ["Juliana Teixeira", "(47) 99318-2205", "ju.teixeira@exemplo.com"],
];

// [paciente, dia relativo, minuto, serviço, dentista, status, origem]
type Row = [number, number, number, string, string, AppointmentStatus | null, Source];
const AGENDA: Row[] = [
  [0, -3, 8 * 60, "limpeza", "helena", "concluida", "site"],
  [3, -3, 14 * 60, "canal", "rafael", "concluida", "painel"],
  [6, -2, 9 * 60, "avaliacao", "helena", "concluida", "instagram"],
  [9, -2, 15 * 60, "restauracao", "rafael", "faltou", "whatsapp"],
  [1, -1, 10 * 60, "avaliacao", "rafael", "concluida", "whatsapp"],
  [12, -1, 16 * 60, "clareamento", "helena", "concluida", "indicacao"],
  [2, 0, 8 * 60 + 30, "limpeza", "helena", null, "site"],
  [4, 0, 10 * 60, "avaliacao", "rafael", null, "whatsapp"],
  [7, 0, 14 * 60, "restauracao", "helena", null, "painel"],
  [10, 0, 15 * 60 + 30, "implante", "rafael", null, "indicacao"],
  [5, 1, 9 * 60, "clareamento", "helena", null, "instagram"],
  [11, 1, 13 * 60 + 30, "canal", "rafael", null, "painel"],
  [13, 1, 16 * 60, "avaliacao", "helena", null, "site"],
  [8, 2, 8 * 60, "avaliacao", "rafael", null, "whatsapp"],
  [0, 2, 11 * 60, "restauracao", "helena", null, "painel"],
  [3, 3, 14 * 60, "canal", "rafael", null, "painel"],
  [6, 3, 9 * 60 + 30, "limpeza", "helena", null, "site"],
  [9, 4, 10 * 60, "restauracao", "rafael", null, "whatsapp"],
  [12, 5, 15 * 60, "avaliacao", "helena", null, "instagram"],
  [1, 6, 9 * 60, "implante", "rafael", null, "whatsapp"],
  [7, 7, 8 * 60 + 30, "limpeza", "helena", null, "painel"],
  [10, 8, 14 * 60, "implante", "rafael", null, "indicacao"],
];

// [paciente, estágio, título, valor, origem, nota]
const DEALS: [number, Stage, string, number | undefined, Source, string][] = [
  [8, "lead", "Quer saber sobre aparelho invisível", undefined, "instagram", "Perguntou pelo direct se atende convênio."],
  [13, "lead", "Dente sensível ao frio", undefined, "site", "Preencheu o formulário do site à noite."],
  [11, "lead", "Orçamento de clareamento", undefined, "whatsapp", "Retornar depois das 17h."],
  [4, "avaliacao", "Avaliação geral", undefined, "whatsapp", "Avaliação marcada para hoje às 10h."],
  [6, "avaliacao", "Lente de contato dental", undefined, "instagram", "Avaliou com a Dra. Helena, quer ver fotos de casos."],
  [1, "orcamento", "Implante unitário, dente 36", 4800, "whatsapp", "Pediu para parcelar em 10 vezes."],
  [9, "orcamento", "Três restaurações em resina", 900, "whatsapp", "Faltou na última consulta, reagendar."],
  [12, "orcamento", "Clareamento + limpeza", 1350, "indicacao", "Indicada pela Mariana."],
  [3, "tratamento", "Canal no dente 26", 1100, "painel", "Segunda sessão marcada."],
  [10, "tratamento", "Implante com enxerto", 6200, "indicacao", "Cirurgia concluída, aguardando cicatrização."],
  [0, "tratamento", "Manutenção e restauração", 380, "site", "Paciente desde 2021."],
];

let counter = 0;
const uid = (p: string) => `${p}_${Date.now().toString(36)}${(counter++).toString(36)}`;

function nearestOpen(day: Date, minute: number, duration: number) {
  // garante que o horário cai dentro do expediente; domingo vira segunda
  let d = day;
  for (let i = 0; i < 7; i++) {
    const ranges = OPENING[d.getDay()] ?? [];
    const fits = ranges.find(([o, c]) => minute >= o && minute + duration <= c);
    if (fits) return at(d, minute);
    if (ranges.length) {
      const last = ranges[ranges.length - 1];
      const m = Math.min(Math.max(minute, ranges[0][0]), last[1] - duration);
      const ok = ranges.find(([o, c]) => m >= o && m + duration <= c);
      if (ok) return at(d, m);
    }
    d = addDays(d, 1);
  }
  return at(day, minute);
}

export function buildSeed(now = new Date()): DbState {
  const today = startOfDay(now);
  const patients: Patient[] = PEOPLE.map(([name, phone, email], i) => ({
    id: `pac_${i + 1}`,
    name,
    phone,
    email,
    createdAt: addDays(today, -60 + i * 3).toISOString(),
  }));

  const taken = new Set<string>();
  const appointments: Appointment[] = [];
  for (const [p, rel, minute, serviceId, dentistId, status, source] of AGENDA) {
    const dur = serviceById(serviceId)!.durationMin;
    const start = nearestOpen(addDays(today, rel), minute, dur);
    const key = `${dentistId}-${start.toISOString()}`;
    if (taken.has(key)) continue;
    taken.add(key);
    const past = start.getTime() < now.getTime();
    appointments.push({
      id: uid("ag"),
      patientId: patients[p].id,
      serviceId,
      dentistId,
      start: start.toISOString(),
      durationMin: dur,
      status: status ?? (past ? "concluida" : rel <= 1 ? "confirmada" : "agendada"),
      source,
    });
  }

  const deals: Deal[] = DEALS.map(([p, stage, title, value, source, note], i) => ({
    id: uid("neg"),
    patientId: patients[p].id,
    stage,
    title,
    value,
    source,
    note,
    updatedAt: new Date(now.getTime() - (i + 1) * 5 * 3600 * 1000).toISOString(),
  }));

  return { patients, appointments, deals, seededOn: isoDate(today) };
}

export const newId = uid;
