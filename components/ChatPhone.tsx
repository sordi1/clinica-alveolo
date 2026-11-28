"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@/lib/bot/useChat";
import { CLINIC } from "@/lib/clinic";
import { fmtTime } from "@/lib/dates";
import { useDb } from "@/lib/store";
import { useMounted } from "@/lib/useMounted";

/** Conversa no estilo WhatsApp, ligada à agenda de verdade da demonstração. */
export function ChatPhone({ compact = false }: { compact?: boolean }) {
  const db = useDb();
  const { messages, typing, send, mode } = useChat();
  const mounted = useMounted();
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    send(draft);
    setDraft("");
  };

  return (
    <div className={`phone${compact ? " phone--compact" : ""}`}>
      <header className="phone__head">
        <span className="phone__avatar" aria-hidden="true">A</span>
        <span className="phone__who">
          <strong>{CLINIC.name}</strong>
          <small>{typing ? "digitando…" : "online"}</small>
        </span>
        <span className={`tag ${mode === "ai" ? "tag--accent" : ""}`} title="Modo do atendimento">
          {mode === "ai" ? "IA Claude" : mode === "rules" ? "Modo demonstração" : "Assistente"}
        </span>
      </header>

      <div className="phone__chat" ref={scroller} role="log" aria-live="polite" aria-label="Conversa com a clínica">
        <p className="phone__day">Hoje</p>
        {messages.map((m) => (
          <div key={m.id} className={`bubble-row bubble-row--${m.from}`}>
            <div className={`bubble bubble--${m.from}${m.booked ? " bubble--booked" : ""}`}>
              <p>{m.text}</p>
              <span className="bubble__time time">
                {mounted ? fmtTime.format(m.at) : ""}
                {m.from === "user" && <span className="bubble__read" aria-label="lida"> ✓✓</span>}
              </span>
            </div>
            {m.options && m.options.length > 0 && (
              <div className="bubble__options" role="group" aria-label="Respostas rápidas">
                {m.options.map((o) => (
                  <button key={o.value} type="button" className="quick" onClick={() => send(o.value, o.label)} disabled={!db || typing}>
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {typing && (
          <div className="bubble-row bubble-row--bot">
            <div className="bubble bubble--bot bubble--typing" aria-label="digitando">
              <span /><span /><span />
            </div>
          </div>
        )}
      </div>

      <form className="phone__compose" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="chat-input">Mensagem</label>
        <input
          id="chat-input"
          className="phone__input"
          name="mensagem"
          autoComplete="off"
          placeholder={db ? "Ex.: quero marcar uma limpeza amanhã…" : "Carregando…"}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!db}
          enterKeyHint="send"
        />
        <button className="phone__send" type="submit" aria-label="Enviar mensagem" disabled={!draft.trim() || typing}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" fill="currentColor" /></svg>
        </button>
      </form>
    </div>
  );
}
