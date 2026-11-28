"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import "@/styles/site.css";
import "@/styles/chat.css";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { BookingDesk, type Pick } from "@/components/Booking";
import { CLINIC } from "@/lib/clinic";
import { ChatPhone } from "@/components/ChatPhone";

export default function Site() {
  const [pick, setPick] = useState<Pick | null>(null);

  const choose = useCallback((p: Pick) => {
    setPick(p);
    document.getElementById("agendar")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  const clearPick = useCallback(() => undefined, []);

  return (
    <>
      <SiteHeader current="inicio" />

      <main id="conteudo">
        <section className="hero hero--inst" id="topo">
          <div className="hero__light" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="container">
            <div className="hero__copy">
              <h1>Odontologia com hora marcada e sem espera.</h1>
              <p className="lead">Clínica geral, estética e implantes em {CLINIC.city.split(",")[0]}.</p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#agendar">Marcar consulta</a>
                <a className="btn" href="#whatsapp">Falar no WhatsApp</a>
              </div>
            </div>
            <ul className="perks">
              <li className="perks__item" style={{ "--t": "var(--p-thu)" } as React.CSSProperties}>
                <strong>Avaliação sem custo</strong>
                <span>A primeira consulta é por nossa conta.</span>
              </li>
              <li className="perks__item" style={{ "--t": "var(--p-fri)" } as React.CSSProperties}>
                <strong>Agenda online em tempo real</strong>
                <span>Você vê os horários livres e escolhe o seu.</span>
              </li>
              <li className="perks__item" style={{ "--t": "var(--p-tue)" } as React.CSSProperties}>
                <strong>WhatsApp a qualquer hora</strong>
                <span>Tire dúvidas e marque até de madrugada.</span>
              </li>
            </ul>
          </div>
        </section>

        <section className="section" id="agendar" aria-labelledby="agendar-title">
          <div className="container">
            <div className="section__head">
              <h2 id="agendar-title">Agende agora</h2>
              <p>
                A primeira avaliação não tem custo. Dúvidas sobre cada atendimento?{" "}
                <Link href="/tratamentos/">Veja os tratamentos</Link>.
              </p>
            </div>
            <div className="tray">
              <BookingDesk pick={pick} onPicked={clearPick} />
            </div>
          </div>
        </section>

        <section className="band plastic" id="whatsapp" aria-labelledby="wa-title" style={{ "--t": "var(--p-thu)" } as React.CSSProperties}>
          <div className="container band__grid">
            <div className="band__copy">
              <h2 id="wa-title">Prefere conversar? Responde no WhatsApp a qualquer hora.</h2>
              <p className="lead">A assistente tira dúvidas e marca a consulta direto na agenda da clínica.</p>
              <p className="band__try">Experimente: &ldquo;tenho dor de dente, tem horário amanhã?&rdquo;</p>
            </div>
            <ChatPhone compact />
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
