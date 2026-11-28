"use client";

import { useCallback, useRef, useState } from "react";
import type { ChatMessage, ContentBlock } from "@/supabase/functions/_shared/agent-spec";
import { greeting, initialLocalState, localReply, type LocalState, type Option } from "./local";
import { runTool } from "./tools";

export interface UiMessage {
  id: string;
  from: "bot" | "user";
  text: string;
  at: Date;
  options?: Option[];
  booked?: boolean;
  status?: "sent" | "read";
}

const CHAT_ENDPOINT = process.env.NEXT_PUBLIC_CHAT_ENDPOINT || "/api/chat";
let seq = 0;
const mid = () => `m${Date.now().toString(36)}${seq++}`;

/** Número fictício da pessoa que testa a demonstração (no WhatsApp real, vem do próprio app). */
function demoPhone() {
  const n = String(Math.floor(10000000 + Math.random() * 89999999));
  return `(47) 9${n.slice(0, 4)}-${n.slice(4)}`;
}

export function useChat() {
  const [messages, setMessages] = useState<UiMessage[]>(() => {
    const g = greeting();
    return [{ id: mid(), from: "bot", text: g.text, options: g.options, at: new Date() }];
  });
  const [typing, setTyping] = useState(false);
  const [mode, setMode] = useState<"unknown" | "ai" | "rules">("unknown");
  const local = useRef<LocalState>(initialLocalState);
  const history = useRef<ChatMessage[]>([{ role: "assistant", content: greeting().text }]);
  const phone = useRef(demoPhone());
  const busy = useRef(false);

  const push = (m: Omit<UiMessage, "id" | "at">) => setMessages((xs) => [...xs, { ...m, id: mid(), at: new Date() }]);

  const tryAi = useCallback(async (): Promise<boolean> => {
    // laço de ferramentas: o Claude pede, o navegador executa, devolve o resultado
    for (let round = 0; round < 5; round++) {
      const res = await fetch(CHAT_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history.current }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { content: ContentBlock[] };
      history.current.push({ role: "assistant", content: data.content });
      const text = data.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
      const uses = data.content.filter((b) => b.type === "tool_use") as Extract<ContentBlock, { type: "tool_use" }>[];
      if (text) push({ from: "bot", text, booked: false });
      if (!uses.length) return true;
      const results: ContentBlock[] = [];
      for (const u of uses) {
        const out = await runTool(u.name, u.input, { phone: phone.current });
        if (u.name === "marcar_consulta" && (out as { ok?: boolean }).ok) {
          setMessages((xs) => xs.map((m, i) => (i === xs.length - 1 && m.from === "bot" ? { ...m, booked: true } : m)));
        }
        results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out) });
      }
      history.current.push({ role: "user", content: results });
    }
    return true;
  }, []);

  const send = useCallback(
    async (text: string, label?: string) => {
      const clean = text.trim();
      if (!clean || busy.current) return;
      busy.current = true;
      // a opção clicada aparece com o rótulo, mas o valor é o que vai para o atendimento
      push({ from: "user", text: label ?? clean, status: "read" });
      setMessages((xs) => xs.map((m) => (m.options ? { ...m, options: undefined } : m)));
      setTyping(true);
      const started = Date.now();
      try {
        let handled = false;
        if (mode !== "rules" && !clean.startsWith("slot:")) {
          history.current.push({ role: "user", content: label ?? clean });
          try {
            handled = await tryAi();
          } catch {
            handled = false;
          }
          if (handled) setMode("ai");
          else {
            history.current.pop();
            setMode("rules");
          }
        }
        if (!handled) {
          const [replies, next] = await localReply(clean, local.current, { phone: phone.current });
          local.current = next;
          // pequena pausa para parecer digitação
          const wait = Math.max(0, 650 - (Date.now() - started));
          await new Promise((r) => setTimeout(r, wait));
          for (const r of replies) push({ from: "bot", text: r.text, options: r.options, booked: Boolean(r.booked) });
          history.current.push({ role: "user", content: label ?? clean });
          history.current.push({ role: "assistant", content: replies.map((r) => r.text).join("\n") });
        }
      } finally {
        setTyping(false);
        busy.current = false;
      }
    },
    [mode, tryAi],
  );

  return { messages, typing, send, mode, phone: phone.current };
}
