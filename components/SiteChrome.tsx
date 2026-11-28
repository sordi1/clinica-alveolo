import Link from "next/link";
import { CLINIC } from "@/lib/clinic";
import { DemoBar } from "./DemoBar";

/** Cabeçalho do site público, igual em todas as páginas. */
export function SiteHeader({ current }: { current: "inicio" | "tratamentos" }) {
  return (
    <>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <DemoBar current="/" />
      <header className="nav">
        <div className="container nav__inner">
          <Link className="wordmark" href="/" translate="no">
            Alvéolo <span>Odontologia</span>
          </Link>
          <nav aria-label="Páginas do site" className="nav__links">
            <Link href="/" aria-current={current === "inicio" ? "page" : undefined}>Início</Link>
            <Link href="/tratamentos/" aria-current={current === "tratamentos" ? "page" : undefined}>Tratamentos e equipe</Link>
            <a href="#visite">Como chegar</a>
          </nav>
          <Link className="btn btn--primary btn--sm" href="/#agendar">Marcar consulta</Link>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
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
          <Link className="btn btn--primary" href="/#agendar">Marcar consulta</Link>
        </div>
      </div>
      <div className="container footer__fine">
        <p>Clínica fictícia criada para demonstração de um sistema de agendamento, CRM e atendimento com IA.</p>
      </div>
    </footer>
  );
}
