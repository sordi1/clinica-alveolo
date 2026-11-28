/** Ícones de traço desenhados para o site (sem biblioteca). */
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

const TOOTH = "M7.5 3.5c-2.2 0-4 1.8-4 4.3 0 1.9.8 3.2 1.4 4.6.6 1.4.8 3 1 4.6.2 1.9.6 3.5 1.8 3.5 1.2 0 1.6-1.8 1.9-3.4.3-1.4.7-2.6 2.4-2.6s2.1 1.2 2.4 2.6c.3 1.6.7 3.4 1.9 3.4 1.2 0 1.6-1.6 1.8-3.5.2-1.6.4-3.2 1-4.6.6-1.4 1.4-2.7 1.4-4.6 0-2.5-1.8-4.3-4-4.3-1.7 0-2.6.9-4.5.9s-2.8-.9-4.5-.9z";

export const Icon = {
  avaliacao: () => (
    <svg {...base}><rect x="5" y="4" width="14" height="17" rx="2.5" /><path d="M9 4.5V3h6v1.5" /><path d="m9 13 2 2 4-4.5" /></svg>
  ),
  limpeza: () => (
    <svg {...base}><path d={TOOTH} /><path d="M17.5 1.5v3M16 3h3" /></svg>
  ),
  clareamento: () => (
    <svg {...base}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
  ),
  restauracao: () => (
    <svg {...base}><path d={TOOTH} /><path d="M10 8.5h4" /></svg>
  ),
  canal: () => (
    <svg {...base}><path d={TOOTH} /><path d="M10.5 9v5M13.5 9v5" /></svg>
  ),
  implante: () => (
    <svg {...base}><path d="M7 3.5h10l-1 5H8z" /><path d="M9 11h6M9.5 14h5M10 17h4M11 20h2" /></svg>
  ),
  check: () => (
    <svg {...base} width={18} height={18}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.5 2.5 5-5.5" /></svg>
  ),
  phone: () => (
    <svg {...base} width={18} height={18}><path d="M5 4h3l1.5 4-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 3 6.2 2 2 0 0 1 5 4z" /></svg>
  ),
  pin: () => (
    <svg {...base} width={18} height={18}><path d="M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
  ),
  clock: () => (
    <svg {...base} width={18} height={18}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  ),
  chat: () => (
    <svg {...base} width={18} height={18}><path d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7z" /><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01" /></svg>
  ),
};

export type ServiceIcon = keyof typeof Icon;
