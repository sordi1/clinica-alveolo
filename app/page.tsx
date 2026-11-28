"use client";

import { useCallback, useState } from "react";
import "@/styles/site.css";
import "@/styles/chat.css";
import { DemoBar } from "@/components/DemoBar";
import { BookingDesk, Organiser, type Pick } from "@/components/Booking";
import { ChatPhone } from "@/components/ChatPhone";
import { CLINIC, DENTISTS, SERVICES } from "@/lib/clinic";

export default function Site() {
  const [pick, setPick] = useState<Pick | null>(null);

  const choose = useCallback((p: Pick) => {
    setPick(p);
    document.getElementById("agendar")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  const clearPick = useCallback(() => undefined, []);

  return (
    <>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <DemoBar current="/" />

      <header className="nav">
        <div className="container nav__inner">
          <a className="wordmark" href="#topo" translate="no">
            Alvéolo <span>Odontologia</span>
          </a>
          <nav aria-label="Seções do site" className="nav__links">
            <a href="#tratamentos">Tratamentos</a>
            <a href="#equipe">Equipe</a>
            <a href="#visite">Como chegar</a>
          </nav>
          <a className="btn btn--primary btn--sm" href="#agendar">Marcar consulta</a>
        </div>
      </header>

      <main id="conteudo">
        <section className="hero" id="topo">
          <div className="hero__light" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="container hero__grid">
            <div className="hero__copy">
              <h1>Sua consulta marcada em um minuto.</h1>
              <p className="lead">Escolha um horário livre ao lado ou fale com a gente pelo WhatsApp.</p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#agendar">Ver todos os horários</a>
                <a className="btn" href="#whatsapp">Conversar no WhatsApp</a>
              </div>
            </div>
            <div className="hero__tray">
              <Organiser onPick={choose} />
            </div>
          </div>
        </section>

        <section className="section" id="agendar" aria-labelledby="agendar-title">
          <div className="container">
            <div className="section__head">
              <h2 id="agendar-title">Agende agora</h2>
              <p>Escolha o atendimento, o dia e o horário. A recepção recebe na hora.</p>
            </div>
            <div className="tray">
              <BookingDesk pick={pick} onPicked={clearPick} />
            </div>
          </div>
        </section>

        <section className="section" id="tratamentos" aria-labelledby="trat-title">
          <div className="container">
            <div className="section__head">
              <h2 id="trat-title">Tratamentos</h2>
              <p>Cada um com a duração real da consulta, para você se programar.</p>
            </div>
            <ul className="services">
              {SERVICES.map((s) => (
                <li key={s.id} className="services__row">
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <span className="time services__dur">{s.durationMin} min</span>
                  <a className="btn btn--sm" href="#agendar" onClick={() => setPick(null)}>
                    Agendar<span className="visually-hidden"> {s.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="band plastic" id="whatsapp" aria-labelledby="wa-title" style={{ "--t": "var(--p-thu)" } as React.CSSProperties}>
          <div className="container band__grid">
            <div className="band__copy">
              <span className="band__num" aria-hidden="true">24h</span>
              <h2 id="wa-title">Responde no WhatsApp, até de madrugada.</h2>
              <p className="lead">A assistente tira dúvidas e marca a consulta direto na agenda da clínica.</p>
              <ul className="band__lines">
                <li><span className="time">Mensagem</span> Pergunte de convênio, endereço ou tratamento.</li>
                <li><span className="time">Agenda</span> Ela oferece os horários livres de verdade.</li>
                <li><span className="time">Lembrete</span> Na véspera, a confirmação chega por mensagem.</li>
              </ul>
              <p className="band__try">Experimente: &ldquo;tenho dor de dente, tem horário amanhã?&rdquo;</p>
            </div>
            <ChatPhone compact />
          </div>
        </section>

        <section className="section" id="equipe" aria-labelledby="equipe-title">
          <div className="container">
            <div className="section__head">
              <h2 id="equipe-title">Quem vai te atender</h2>
            </div>
            <div className="team">
              {DENTISTS.map((d) => (
                <article key={d.id} className="team__card label">
                  <span className="team__tab" style={{ background: d.tint }} aria-hidden="true" />
                  <h3>{d.name}</h3>
                  <p className="team__spec">{d.specialty}</p>
                  <ul className="team__does" aria-label={`Atendimentos com ${d.short}`}>
                    {SERVICES.filter((s) => s.dentistIds.includes(d.id)).map((s) => (
                      <li key={s.id}><span>{s.name}</span><span className="time">{s.durationMin} min</span></li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="ink" aria-label="Avaliação">
          <div className="container ink__grid">
            <div>
              <p className="ink__statement">A primeira avaliação é por nossa conta.</p>
              <a className="btn btn--primary ink__cta" href="#agendar">Marcar avaliação</a>
            </div>
            <div className="ink__list">
              <p className="ink__line">Convênios aceitos</p>
              <ul>
                {CLINIC.insurance.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" id="visite">
        <div className="container footer__grid">
          <div>
            <p className="wordmark" translate="no">Alvéolo <span>Odontologia</span></p>
            <p className="footer__addr">{CLINIC.address}<br />{CLINIC.city}</p>
          </div>
          <dl className="footer__hours">
            {CLINIC.hours.map((h) => (
              <div key={h.days}>
                <dt>{h.days}</dt>
                <dd className="time">{h.time}</dd>
              </div>
            ))}
            <div>
              <dt>Domingo</dt>
              <dd>Fechado</dd>
            </div>
          </dl>
          <div className="footer__cta">
            <p>Telefone <span className="time">{CLINIC.phoneDisplay}</span></p>
            <a className="btn btn--primary" href="#agendar">Marcar consulta</a>
          </div>
        </div>
        <div className="container footer__fine">
          <p>Clínica fictícia criada para demonstração de um sistema de agendamento, CRM e atendimento com IA.</p>
        </div>
      </footer>
    </>
  );
}
