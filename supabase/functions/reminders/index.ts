// Lembrete da véspera pelo WhatsApp. Rodar uma vez por dia (pg_cron, ver README).
// Fora da janela de 24 h o WhatsApp só aceita mensagens de modelo aprovado pela Meta:
// crie o modelo "lembrete_consulta" (pt_BR) com o corpo:
//   "Olá, {{1}}! Lembrete da sua consulta de {{2}} amanhã às {{3}} na Clínica Alvéolo. Se precisar remarcar, é só responder esta mensagem."
// Segredos: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, REMINDERS_SECRET

import { createClient } from "npm:@supabase/supabase-js@2";
import { SERVICES } from "../_shared/clinic-data.ts";
import { todayLocal } from "../_shared/slots-server.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.headers.get("x-reminders-secret") !== env("REMINDERS_SECRET")) return new Response("forbidden", { status: 403 });

  const today = todayLocal();
  const [y, m, d] = today.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, d + 1, 3)); // amanhã 00:00 em São Paulo
  const to = new Date(from.getTime() + 86400_000);

  const { data, error } = await db
    .from("appointments")
    .select("id, start_at, service_id, patients(name, phone_digits)")
    .gte("start_at", from.toISOString())
    .lt("start_at", to.toISOString())
    .in("status", ["agendada", "confirmada"]);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0;
  for (const a of data ?? []) {
    const p = a.patients as unknown as { name: string; phone_digits: string };
    const hora = new Date(new Date(a.start_at).getTime() - 3 * 3600_000).toISOString().slice(11, 16);
    const res = await fetch(`https://graph.facebook.com/v21.0/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: `55${p.phone_digits}`,
        type: "template",
        template: {
          name: "lembrete_consulta",
          language: { code: "pt_BR" },
          components: [{ type: "body", parameters: [p.name.split(" ")[0], SERVICES.find((s) => s.id === a.service_id)?.name.toLowerCase() ?? "consulta", hora].map((t) => ({ type: "text", text: t })) }],
        },
      }),
    });
    if (res.ok) sent++;
    else console.error("lembrete", a.id, await res.text());
  }
  return Response.json({ sent, total: data?.length ?? 0 });
});
