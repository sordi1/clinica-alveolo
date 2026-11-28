"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CLINIC } from "@/lib/clinic";
import { Icon } from "./site/Icons";

function Logo() {
  return (
    <Link className="brand" href="/" translate="no" aria-label={`${CLINIC.name}, início`}>
      <span className="brand__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" rx="9" fill="currentColor" /><path d="M11.2 8.5c-2 0-3.5 1.6-3.5 3.8 0 1.6.7 2.7 1.2 3.9.5 1.2.7 2.5.9 3.9.2 1.6.5 3 1.6 3 1 0 1.4-1.5 1.6-2.9.3-1.2.6-2.2 3-2.2s2.7 1 3 2.2c.2 1.4.6 2.9 1.6 2.9 1.1 0 1.4-1.4 1.6-3 .2-1.4.4-2.7.9-3.9.5-1.2 1.2-2.3 1.2-3.9 0-2.2-1.5-3.8-3.5-3.8-1.5 0-2.2.8-4.8.8s-3.3-.8-4.8-.8z" fill="var(--color-accent-ink)" /></svg>
      </span>
      <span className="brand__name">Alvéolo<small>Odontologia</small></span>
    </Link>
  );
}

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <header className={`site-nav${scrolled ? " is-scrolled" : ""}`}>
        <div className="container site-nav__inner">
          <Logo />
          <nav aria-label="Seções do site" className="site-nav__links">
            <a href="/#tratamentos">Tratamentos</a>
            <a href="/#equipe">Equipe</a>
            <a href="/#duvidas">Dúvidas</a>
            <a href="/#contato">Contato</a>
          </nav>
          <div className="site-nav__cta">
            <a className="site-nav__phone" href="#contato"><Icon.phone /><span className="time">{CLINIC.phoneDisplay}</span></a>
            <a className="btn btn--primary btn--sm" href="/#agendar">Agendar consulta</a>
          </div>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer" id="contato">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <Logo />
          <p>Clínica geral, estética e implantes com agenda online e atendimento pelo WhatsApp.</p>
        </div>
        <div>
          <h2>Endereço</h2>
          <p className="site-footer__line"><Icon.pin />{CLINIC.address}<br />{CLINIC.city}</p>
        </div>
        <div>
          <h2>Horários</h2>
          <ul className="site-footer__hours">
            {CLINIC.hours.map((h) => (
              <li key={h.days}><span>{h.days}</span><span className="time">{h.time}</span></li>
            ))}
            <li><span>Domingo</span><span>Fechado</span></li>
          </ul>
        </div>
        <div>
          <h2>Contato</h2>
          <p className="site-footer__line"><Icon.phone /><span className="time">{CLINIC.phoneDisplay}</span></p>
          <p className="site-footer__line"><Icon.chat /><span className="time">{CLINIC.whatsappDisplay}</span></p>
          <a className="btn btn--primary btn--sm site-footer__cta" href="/#agendar">Agendar consulta</a>
        </div>
      </div>
      <div className="container site-footer__fine">
        <p>© {CLINIC.name}. Clínica fictícia criada para demonstração.</p>
        <p>Fotos: Unsplash</p>
      </div>
    </footer>
  );
}

/** Selo discreto de demonstração, no canto da tela, com atalhos para as outras partes. */
export function DemoBadge() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    try { if (sessionStorage.getItem("demo-badge") === "0") setOpen(false); } catch { /* sem armazenamento */ }
  }, []);
  const close = () => { setOpen(false); try { sessionStorage.setItem("demo-badge", "0"); } catch { /* ok */ } };
  if (!open) {
    return <button type="button" className="demo-badge demo-badge--min" onClick={() => setOpen(true)} aria-label="Abrir menu da demonstração">Demo</button>;
  }
  return (
    <aside className="demo-badge" aria-label="Demonstração">
      <p><strong>Projeto demonstrativo.</strong> Teste à vontade: os dados voltam ao original todo dia.</p>
      <div className="demo-badge__links">
        <Link href="/painel/">Painel da clínica</Link>
        <Link href="/whatsapp/">Chat com IA</Link>
      </div>
      <button type="button" className="demo-badge__close" onClick={close} aria-label="Minimizar aviso de demonstração">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
    </aside>
  );
}
