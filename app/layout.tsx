import type { Metadata, Viewport } from "next";
import "@fontsource/schibsted-grotesk/700.css";
import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import "@/styles/globals.css";
import { CLINIC } from "@/lib/clinic";

export const metadata: Metadata = {
  title: `${CLINIC.name} ${CLINIC.tagline} · demonstração`,
  description: "Site com agendamento online, painel com agenda, pacientes e CRM, e atendimento com IA no WhatsApp para clínicas odontológicas.",
};

export const viewport: Viewport = {
  themeColor: "#f8f6f0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
