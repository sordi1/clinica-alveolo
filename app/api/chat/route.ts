import { NextResponse } from "next/server";
import { callClaude, systemPrompt, type ChatMessage } from "@/supabase/functions/_shared/agent-spec";

/**
 * Proxy para o Claude. A chave fica só no servidor.
 * As ferramentas (listar horários, marcar) rodam no navegador, sobre os dados de cada visitante.
 * Sem ANTHROPIC_API_KEY, responde 503 e o chat usa o atendimento por regras.
 */

const MAX_MESSAGES = 40;
const MAX_CHARS = 12000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQ_PER_WINDOW = 60;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  return list.length > MAX_REQ_PER_WINDOW;
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ai_disabled" }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  let body: { messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-MAX_MESSAGES) : [];
  if (!messages.length || JSON.stringify(messages).length > MAX_CHARS * 4) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  // a conversa precisa começar pela pessoa
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  try {
    const out = await callClaude({
      apiKey,
      model: process.env.CLAUDE_MODEL || undefined,
      system: systemPrompt(new Date(), "whatsapp"),
      messages,
    });
    return NextResponse.json({ content: out.content, stop_reason: out.stop_reason });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
