import Link from "next/link";
import "@/styles/site.css";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { CLINIC, DENTISTS, SERVICES } from "@/lib/clinic";

export const metadata = { title: "Tratamentos e equipe · Clínica Alvéolo" };

export default function Tratamentos() {
  return (
    <>
      <SiteHeader current="tratamentos" />
      <main id="conteudo">
        <section className="section section--first" aria-labelledby="trat-title">
          <div className="container">
            <div className="section__head">
              <h1 id="trat-title" className="page-title">Tratamentos</h1>
              <p>Cada um com a duração real da consulta, para você se programar.</p>
            </div>
            <ul className="services">
              {SERVICES.map((s) => (
                <li key={s.id} className="services__row">
                  <h2 className="services__name">{s.name}</h2>
                  <p>{s.description}</p>
                  <span className="time services__dur">{s.durationMin} min</span>
                  <Link className="btn btn--sm" href="/#agendar">
                    Agendar<span className="visually-hidden"> {s.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section" id="equipe" aria-labelledby="equipe-title">
          <div className="container team-grid">
            <div>
              <h2 id="equipe-title">Quem vai te atender</h2>
              <div className="team">
                {DENTISTS.map((d) => (
                  <article key={d.id} className="team__card label">
                    <span className="team__tab" style={{ background: d.tint }} aria-hidden="true" />
                    <h3>{d.name}</h3>
                    <p className="team__spec">{d.specialty}</p>
                  </article>
                ))}
              </div>
            </div>
            <div className="insurance">
              <h2>Convênios</h2>
              <ul>
                {CLINIC.insurance.map((i) => <li key={i}>{i}</li>)}
              </ul>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
