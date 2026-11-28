"use client";

import Link from "next/link";
import "@/styles/home.css";
import { BookingApp } from "@/components/BookingApp";
import { Icon } from "@/components/site/Icons";
import { CLINIC } from "@/lib/clinic";

export default function Home() {
  return (
    <div className="home">
      <a className="skip" href="#agendar">Pular para o agendamento</a>
      <header className="home__bar">
        <div className="home__brand" translate="no">
          <span className="home__logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="36" height="36"><rect width="32" height="32" rx="10" fill="currentColor" /><path d="M11.2 8.5c-2 0-3.5 1.6-3.5 3.8 0 1.6.7 2.7 1.2 3.9.5 1.2.7 2.5.9 3.9.2 1.6.5 3 1.6 3 1 0 1.4-1.5 1.6-2.9.3-1.2.6-2.2 3-2.2s2.7 1 3 2.2c.2 1.4.6 2.9 1.6 2.9 1.1 0 1.4-1.4 1.6-3 .2-1.4.4-2.7.9-3.9.5-1.2 1.2-2.3 1.2-3.9 0-2.2-1.5-3.8-3.5-3.8-1.5 0-2.2.8-4.8.8s-3.3-.8-4.8-.8z" fill="#fff" /></svg>
          </span>
          <span>
            <strong>{CLINIC.name}</strong>
            <small>{CLINIC.city}</small>
          </span>
        </div>
        <Link className="home__wa" href="/whatsapp/"><Icon.chat />WhatsApp</Link>
      </header>

      <main id="agendar" className="home__main">
        <BookingApp />

        <ul className="home__info">
          <li><Icon.pin /><span>{CLINIC.address}</span></li>
          <li><Icon.clock /><span>Seg a sex, 8h às 18h. Sáb, 8h às 12h</span></li>
          <li><Icon.check /><span>{CLINIC.insurance.filter((i) => i !== "Particular").join(", ")} e particular</span></li>
        </ul>
      </main>

      <footer className="home__foot">
        <p>Demonstração com clínica fictícia.</p>
        <nav aria-label="Outras partes da demonstração">
          <Link href="/painel/">Painel da clínica</Link>
          <Link href="/whatsapp/">Chat com IA</Link>
        </nav>
      </footer>
    </div>
  );
}
