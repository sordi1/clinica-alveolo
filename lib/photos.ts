/**
 * Fotos de demonstração (Unsplash, licença gratuita para uso comercial).
 * Para um cliente real, troque pelos arquivos da clínica em /public e atualize os caminhos.
 */
const u = (id: string) => (w: number, h?: number) =>
  `https://images.unsplash.com/photo-${id}?w=${w}${h ? `&h=${h}` : ""}&fit=crop&auto=format&q=75`;

export const PHOTOS = {
  hero: { src: u("1777331903190-341a3dd0441b"), alt: "Dentista conversando com uma paciente no consultório", w: 1600, h: 1100 },
  clinic: { src: u("1629909613654-28e377c37b09"), alt: "Consultório claro com cadeira odontológica e equipamentos", w: 1400, h: 1000 },
  smile: { src: u("1489278353717-f64c6ee8a4d2"), alt: "Mulher sorrindo", w: 900, h: 900 },
  implant: { src: u("1593022356769-11f762e25ed9"), alt: "Modelo de implante dentário", w: 900, h: 700 },
  aligner: { src: u("1564420228450-d9a5bc8d6565"), alt: "Alinhadores transparentes e kit de clareamento", w: 900, h: 700 },
  helena: { src: u("1670191247079-f9713ae06dcf"), alt: "Retrato da Dra. Helena Prado", w: 700, h: 820 },
  rafael: { src: u("1674775372058-c4c8813c6611"), alt: "Retrato do Dr. Rafael Moura", w: 700, h: 820 },
};

export type Photo = (typeof PHOTOS)[keyof typeof PHOTOS];

export function srcSet(p: Photo, widths: number[]) {
  return widths.map((w) => `${p.src(w, Math.round((w * p.h) / p.w))} ${w}w`).join(", ");
}
