"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import "@/styles/site.css";
import "@/styles/chat.css";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { BookingDesk, NextSlotCard, type Pick } from "@/components/Booking";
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
        <section className="hero" id="topo">
          <div className="hero__light" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="container hero__grid">
            <div className="hero__copy">
              <h1>Sua consulta marcada em um minuto.</h1>
              <p className="lead">Escolha um horário livre ou fale com a gente pelo WhatsApp.</p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#agendar">Ver todos os horários</a>
                <a className="btn" href="#whatsapp">Conversar no WhatsApp</a>
              </div>
              <p className="hero__note">A primeira avaliação não tem custo.</p>
            </div>
            <div className="hero__tray">
              <NextSlotCard onPick={choose} />
            </div>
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
