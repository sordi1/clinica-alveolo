"use client";

import "@/styles/chat.css";
import "@/styles/whatsapp.css";
import { DemoBar } from "@/components/DemoBar";
import { ChatPhone } from "@/components/ChatPhone";

const TRY = [
  "Quanto custa um clareamento?",
  "Vocês atendem Amil Dental?",
  "Quero marcar uma limpeza sexta de manhã",
  "Estou com dor de dente, tem horário hoje?",
];

export default function WhatsAppDemo() {
  return (
    <>
      <a className="skip" href="#chat">Pular para a conversa</a>
      <DemoBar current="/whatsapp/" />
      <main className="wa container">
        <div className="wa__copy">
          <h1>Atendimento no WhatsApp com IA</h1>
          <p className="lead">Converse como um paciente. Quando a consulta for marcada, ela aparece na hora na agenda do painel.</p>
          <a className="btn btn--primary" href="/painel/?aba=agenda" target="_blank" rel="noopener">Abrir o painel em outra aba</a>
          <div className="wa__try">
            <h2>Frases para testar</h2>
            <ul>
              {TRY.map((t) => <li key={t}>&ldquo;{t}&rdquo;</li>)}
            </ul>
          </div>
          <p className="wa__note">
            Aqui a conversa roda no navegador, para qualquer pessoa testar sem instalar nada. Na clínica, o mesmo
            assistente responde no número de WhatsApp dela, pela API oficial da Meta.
          </p>
        </div>
        <div id="chat" className="wa__phone">
          <ChatPhone />
        </div>
      </main>
    </>
  );
}
