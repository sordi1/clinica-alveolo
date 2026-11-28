"use client";

import { useCallback, useState } from "react";
import "@/styles/site.css";
import "@/styles/chat.css";
import { DemoBadge, SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { BookingDesk, NextSlotCard, type Pick } from "@/components/Booking";
import { ChatPhone } from "@/components/ChatPhone";
import { Icon, type ServiceIcon } from "@/components/site/Icons";
import { CLINIC, DENTISTS, SERVICES } from "@/lib/clinic";
import { PHOTOS, srcSet } from "@/lib/photos";

const FAQ = [
  { q: "A primeira consulta é paga?", a: "Não. A avaliação inicial não tem custo: a dentista examina, tira suas dúvidas e monta o plano de tratamento com os valores." },
  { q: "Vocês atendem convênio?", a: `Sim. Atendemos ${CLINIC.insurance.filter((i) => i !== "Particular").join(", ")} e também particular.` },
  { q: "Posso parcelar o tratamento?", a: "Sim. O orçamento é passado depois da avaliação, com opções de parcelamento no cartão." },
  { q: "E se eu estiver com dor?", a: "Marque o primeiro horário livre pelo site ou mande mensagem no WhatsApp. Casos de dor têm prioridade na agenda." },
  { q: "Como remarco ou cancelo?", a: "É só responder a mensagem de confirmação no WhatsApp. A recepção encontra um novo horário com você." },
];

const PHOTO_BY_DENTIST: Record<string, typeof PHOTOS.helena> = { helena: PHOTOS.helena, rafael: PHOTOS.rafael };

export default function Site() {
  const [pick, setPick] = useState<Pick | null>(null);
  const [preset, setPreset] = useState<{ serviceId: string; n: number } | null>(null);

  const scrollToBooking = () =>
    document.getElementById("agendar")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  const choose = useCallback((p: Pick) => {
    setPick(p);
    scrollToBooking();
  }, []);
  const clearPick = useCallback(() => undefined, []);

  return (
    <>
      <SiteHeader />

      <main id="conteudo">
        {/* ---------- topo ---------- */}
        <section className="hero2" id="topo">
          <div className="container hero2__grid">
            <div className="hero2__copy">
              <h1>Odontologia com hora marcada e sem espera.</h1>
              <p className="lead">Clínica geral, estética e implantes em {CLINIC.city.split(",")[0]}. Escolha o horário pelo site ou fale com a gente no WhatsApp.</p>
              <div className="hero__actions">
                <a className="btn btn--primary" href="#agendar">Agendar consulta</a>
                <a className="btn" href="#whatsapp">Falar no WhatsApp</a>
              </div>
              <ul className="trust">
                <li><Icon.check />Avaliação sem custo</li>
                <li><Icon.check />Principais convênios</li>
                <li><Icon.check />Agenda online</li>
              </ul>
            </div>
            <div className="hero2__media">
              <img
                className="hero2__photo"
                src={PHOTOS.hero.src(1200, 900)}
                srcSet={srcSet(PHOTOS.hero, [640, 960, 1200, 1600])}
                sizes="(max-width: 64rem) 100vw, 50vw"
                width={1200}
                height={900}
                alt={PHOTOS.hero.alt}
                fetchPriority="high"
              />
              <NextSlotCard onPick={choose} className="hero2__card" />
            </div>
          </div>
        </section>

        {/* ---------- convênios ---------- */}
        <section className="insurers" aria-label="Convênios aceitos">
          <div className="container insurers__inner">
            <p>Convênios aceitos</p>
            <ul>
              {CLINIC.insurance.filter((i) => i !== "Particular").map((i) => <li key={i}>{i}</li>)}
              <li>Particular</li>
            </ul>
          </div>
        </section>

        {/* ---------- tratamentos ---------- */}
        <section className="section" id="tratamentos" aria-labelledby="trat-title">
          <div className="container">
            <header className="sec-head">
              <h2 id="trat-title">Tratamentos</h2>
              <p>Do check-up ao implante, com a duração real de cada consulta para você se programar.</p>
            </header>
            <ul className="cards">
              {SERVICES.map((s) => {
                const I = Icon[s.id as ServiceIcon];
                return (
                  <li key={s.id} className="svc">
                    <span className="svc__icon">{I ? <I /> : null}</span>
                    <h3>{s.name}</h3>
                    <p>{s.description}</p>
                    <div className="svc__foot">
                      <span className="time">{s.durationMin} min</span>
                      <button
                        type="button"
                        className="svc__link"
                        onClick={() => { setPreset({ serviceId: s.id, n: Date.now() }); setPick(null); scrollToBooking(); }}
                      >
                        Agendar<span className="visually-hidden"> {s.name}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ---------- agendamento ---------- */}
        <section className="section section--tint" id="agendar" aria-labelledby="agendar-title">
          <div className="container">
            <header className="sec-head">
              <h2 id="agendar-title">Agende sua consulta</h2>
              <p>Escolha o atendimento, o dia e o horário. A recepção recebe na hora e confirma pelo WhatsApp.</p>
            </header>
            <div className="tray">
              <BookingDesk pick={pick} onPicked={clearPick} preset={preset} />
            </div>
          </div>
        </section>

        {/* ---------- clínica e equipe ---------- */}
        <section className="section" id="equipe" aria-labelledby="equipe-title">
          <div className="container about">
            <figure className="about__photo">
              <img
                src={PHOTOS.clinic.src(900, 1000)}
                srcSet={srcSet({ ...PHOTOS.clinic, w: 900, h: 1000 }, [480, 900, 1200])}
                sizes="(max-width: 64rem) 100vw, 45vw"
                width={900}
                height={1000}
                alt={PHOTOS.clinic.alt}
                loading="lazy"
              />
            </figure>
            <div className="about__copy">
              <h2 id="equipe-title">Quem vai cuidar do seu sorriso</h2>
              <p className="lead">Um consultório claro e tranquilo, com dois especialistas e tempo de sobra em cada consulta.</p>
              <div className="team2">
                {DENTISTS.map((d) => {
                  const ph = PHOTO_BY_DENTIST[d.id];
                  return (
                    <article key={d.id} className="doc">
                      {ph && (
                        <img src={ph.src(320, 380)} srcSet={`${ph.src(320, 380)} 1x, ${ph.src(640, 760)} 2x`} width={320} height={380} alt={ph.alt} loading="lazy" />
                      )}
                      <div className="doc__body">
                        <h3>{d.name}</h3>
                        <p>{d.specialty}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ---------- WhatsApp ---------- */}
        <section className="band plastic" id="whatsapp" aria-labelledby="wa-title" style={{ "--t": "var(--p-thu)" } as React.CSSProperties}>
          <div className="container band__grid">
            <div className="band__copy">
              <h2 id="wa-title">Prefere conversar? A gente responde no WhatsApp a qualquer hora.</h2>
              <p className="lead">A assistente tira dúvidas e marca a consulta direto na agenda da clínica.</p>
              <ul className="trust trust--col">
                <li><Icon.check />Horários livres de verdade, sem ida e volta</li>
                <li><Icon.check />Confirmação e lembrete na véspera</li>
                <li><Icon.check />Recepção assume quando você pedir</li>
              </ul>
              <p className="band__try">Experimente: &ldquo;tenho dor de dente, tem horário amanhã?&rdquo;</p>
            </div>
            <ChatPhone compact />
          </div>
        </section>

        {/* ---------- dúvidas ---------- */}
        <section className="section" id="duvidas" aria-labelledby="faq-title">
          <div className="container faq">
            <header className="sec-head sec-head--stack">
              <h2 id="faq-title">Dúvidas frequentes</h2>
              <p>Não achou o que procura? Chame no WhatsApp.</p>
            </header>
            <div className="faq__list">
              {FAQ.map((f) => (
                <details key={f.q} className="faq__item">
                  <summary>{f.q}<span className="faq__plus" aria-hidden="true" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- chamada final ---------- */}
        <section className="cta" aria-labelledby="cta-title">
          <div className="container cta__inner">
            <div>
              <h2 id="cta-title">Sua avaliação está a um clique.</h2>
              <p>Escolha o horário agora e receba a confirmação no WhatsApp.</p>
            </div>
            <a className="btn cta__btn" href="#agendar">Agendar consulta</a>
          </div>
        </section>
      </main>

      <SiteFooter />
      <DemoBadge />
    </>
  );
}
