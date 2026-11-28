const LOCALE = "pt-BR";

export const fmtTime = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });
export const fmtWeekday = new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
export const fmtWeekdayShort = new Intl.DateTimeFormat(LOCALE, { weekday: "short" });
export const fmtDayMonth = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long" });
export const fmtDayMonthShort = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit" });
export const fmtDateLong = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long" });
export const fmtMoney = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfWeek(d: Date) {
  // semana começando na segunda
  const x = startOfDay(d);
  const wd = (x.getDay() + 6) % 7;
  return addDays(x, -wd);
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function isoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseIsoDate(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function at(day: Date, minutes: number) {
  const x = startOfDay(day);
  x.setMinutes(minutes);
  return x;
}

export function minutesOf(d: Date) {
  return d.getHours() * 60 + d.getMinutes();
}

export function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "hoje", "amanhã" ou "quinta, 3 de dezembro" */
export function relativeDay(d: Date, now = new Date()) {
  if (sameDay(d, now)) return "hoje";
  if (sameDay(d, addDays(now, 1))) return "amanhã";
  return `${fmtWeekday.format(d).replace("-feira", "")}, ${fmtDayMonth.format(d)}`;
}

/** Semana que a agenda abre: no fim de semana (sábado à tarde e domingo), já a seguinte. */
export function defaultWeek(now = new Date()) {
  const weekend = now.getDay() === 0 || (now.getDay() === 6 && now.getHours() >= 12);
  return startOfWeek(weekend ? addDays(now, 2) : now);
}
