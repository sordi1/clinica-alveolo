// Webhook do WhatsApp Cloud API (Meta) → Claude → agenda no Postgres → resposta no WhatsApp.
//
// Segredos (supabase secrets set ...):
//   ANTHROPIC_API_KEY, WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem nas Edge Functions.
// Deploy sem verificação de JWT, porque quem chama é a Meta:
//   supabase functions deploy whatsapp --no-verify-jwt

import { createClient } from "npm:@supabase/supabase-js@2";
import { callClaude, systemPrompt, type ChatMessage, type ContentBlock } from "../_shared/agent-spec.ts";
import { DENTISTS } from "../_shared/clinic-data.ts";
import { describe, freeSlotsForDate, nextFreeSlots, type Busy } from "../_shared/slots-server.ts";

const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`Falta o segredo ${k}`);
  return v;
};

const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const GRAPH = "https://graph.facebook.com/v21.0";

async function verifySignature(req: Request, raw: string) {
  const header = req.headers.get("x-hub-signature-256") ?? "";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env("WHATSAPP_APP_SECRET")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = "sha256=" + [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex.length !== header.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ header.charCodeAt(i);
  return diff === 0;
}

async function sendText(to: string, body: string) {
  const res = await fetch(`${GRAPH}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }),
  });
  if (!res.ok) console.error("WhatsApp send", res.status, await res.text());
}

/** "5547999998888" → "(47) 99999-8888" */
function formatPhone(waId: string) {
  const d = waId.replace(/^55/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
}

async function busyBetween(fromIso: string, days: number): Promise<Busy[]> {
  const to = new Date(new Date(fromIso).getTime() + days * 86400_000).toISOString();
  const { data, error } = await db.rpc("busy_times", { p_from: fromIso, p_to: to });
  if (error) throw error;
  return data as Busy[];
}

async function runTool(name: string, input: Record<string, unknown>, waId: string) {
  const dentistName = (id: string) => DENTISTS.find((d) => d.id === id)?.short ?? id;
  if (name === "listar_horarios") {
    const servico = String(input.servico ?? "avaliacao");
    const busy = await busyBetween(new Date().toISOString(), 22);
    let slots = typeof input.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.data)
      ? freeSlotsForDate(input.data, servico, busy)
      : nextFreeSlots(servico, busy, 8, 3);
    if (input.periodo === "manha") slots = slots.filter((s) => s.local.hora < "12:00");
    if (input.periodo === "tarde") slots = slots.filter((s) => s.local.hora >= "12:00");
    return {
      servico,
      horarios: slots.slice(0, 8).map((s) => ({ inicio: s.inicio, dentista: s.dentista, descricao: describe(s, dentistName(s.dentista)) })),
      observacao: slots.length ? undefined : "Sem horários livres nesse dia. Ofereça outro dia.",
    };
  }
  if (name === "marcar_consulta") {
    const { data, error } = await db.rpc("book_appointment", {
      p_name: String(input.nome ?? ""),
      p_phone: formatPhone(waId),
      p_service_id: String(input.servico ?? ""),
      p_dentist_id: String(input.dentista ?? ""),
      p_start: String(input.inicio ?? ""),
      p_source: "whatsapp",
      p_notes: input.observacao ? String(input.observacao) : null,
    });
    if (error) {
      const taken = /overlap|exclusion|conflict/i.test(error.message);
      return { ok: false, erro: taken ? "Esse horário acabou de ser ocupado." : error.message };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, consulta: row.id };
  }
  return { error: `Ferramenta desconhecida: ${name}` };
}

async function handleMessage(waId: string, msgId: string, text: string) {
  // a Meta reenvia o mesmo evento se a resposta demora: ignora repetidos
  const { data: dup } = await db.from("wa_messages").select("id").eq("wa_id", waId).contains("content", { wa_msg_id: msgId }).limit(1);
  if (dup?.length) return;

  const { data: past } = await db.from("wa_messages").select("role, content").eq("wa_id", waId)
    .gte("created_at", new Date(Date.now() - 3 * 86400_000).toISOString())
    .order("created_at", { ascending: false }).limit(24);

  const history: ChatMessage[] = (past ?? []).reverse().map((r) => ({
    role: r.role as "user" | "assistant",
    content: (r.content as { blocks?: ContentBlock[]; text?: string }).blocks ?? (r.content as { text: string }).text,
  }));
  // começa sempre numa mensagem de texto da pessoa (nunca no meio de uma volta com ferramentas)
  while (history.length && !(history[0].role === "user" && typeof history[0].content === "string")) history.shift();
  // o histórico precisa terminar numa resposta do assistente (sem tool_use pendente)
  while (history.length && history[history.length - 1].role === "user") history.pop();

  const turn: ChatMessage[] = [{ role: "user", content: text }];
  await db.from("wa_messages").insert({ wa_id: waId, role: "user", content: { text, wa_msg_id: msgId } });

  let reply = "";
  for (let round = 0; round < 5; round++) {
    const out = await callClaude({ apiKey: env("ANTHROPIC_API_KEY"), model: Deno.env.get("CLAUDE_MODEL") || undefined, system: systemPrompt(new Date(), "whatsapp"), messages: [...history, ...turn] });
    turn.push({ role: "assistant", content: out.content });
    reply = out.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n").trim();
    const uses = out.content.filter((b) => b.type === "tool_use") as Extract<ContentBlock, { type: "tool_use" }>[];
    if (!uses.length) break;
    const results: ContentBlock[] = [];
    for (const u of uses) results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(await runTool(u.name, u.input, waId)) });
    turn.push({ role: "user", content: results });
  }

  // guarda as voltas com ferramentas para o contexto da próxima mensagem
  const rows = turn.slice(1).map((m) => ({ wa_id: waId, role: m.role, content: typeof m.content === "string" ? { text: m.content } : { blocks: m.content } }));
  if (rows.length) await db.from("wa_messages").insert(rows);
  if (reply) await sendText(waId, reply);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // verificação do webhook no painel da Meta
  if (req.method === "GET") {
    if (url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env("WHATSAPP_VERIFY_TOKEN")) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("forbidden", { status: 403 });
  }

  const raw = await req.text();
  if (!(await verifySignature(req, raw))) return new Response("bad signature", { status: 401 });

  const body = JSON.parse(raw);
  const value = body?.entry?.[0]?.changes?.[0]?.value;
  const msg = value?.messages?.[0];
  if (!msg) return new Response("ok"); // status de entrega, leitura etc.

  const text = msg.type === "text" ? msg.text?.body : msg.type === "interactive" ? (msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title) : null;
  const work = text
    ? handleMessage(msg.from, msg.id, String(text).slice(0, 2000))
    : sendText(msg.from, "Por enquanto eu só consigo ler mensagens de texto. Pode escrever pra mim?");

  // responde 200 rápido para a Meta e termina o trabalho em segundo plano
  // @ts-ignore EdgeRuntime existe nas Edge Functions do Supabase
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work.catch(console.error));
  else await work.catch(console.error);
  return new Response("ok");
});
