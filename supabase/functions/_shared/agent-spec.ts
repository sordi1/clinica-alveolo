// Prompt e ferramentas do assistente. Usado pelo site (/api/chat) e pela Edge Function do WhatsApp.
import { CLINIC, DENTISTS, SERVICES } from "./clinic-data.ts";

export const MODEL = "claude-haiku-5-5";

export function systemPrompt(now: Date, channel: "site" | "whatsapp") {
  const hoje = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(now);
  const servicos = SERVICES.map((s) => `- ${s.name} (id: ${s.id}, ${s.durationMin} min): ${s.description}`).join("\n");
  const equipe = DENTISTS.map((d) => `- ${d.name} (id: ${d.id}): ${d.specialty}`).join("\n");
  const horarios = CLINIC.hours.map((h) => `${h.days}, ${h.time}`).join("; ");

  return `Você é a recepcionista virtual da ${CLINIC.name} ${CLINIC.tagline}, atendendo pelo ${channel === "whatsapp" ? "WhatsApp" : "chat do site"}.
Agora são ${hoje} (horário de Brasília).

Clínica
- Endereço: ${CLINIC.address}, ${CLINIC.city}
- Atendimento: ${horarios}. Domingo fechado.
- Telefone: ${CLINIC.phoneDisplay}
- Convênios aceitos: ${CLINIC.insurance.join(", ")}
- A primeira avaliação não tem custo. Valores de tratamento só são passados depois da avaliação, porque dependem do caso.

Serviços
${servicos}

Equipe
${equipe}

Como atender
- Escreva como uma pessoa no WhatsApp: mensagens curtas, de 1 a 3 frases, em português do Brasil, simpáticas e sem exagero. Use no máximo um emoji por mensagem, e só quando combinar.
- Para marcar consulta: descubra o serviço (na dúvida, ofereça a Avaliação), consulte os horários com a ferramenta listar_horarios e ofereça de 2 a 4 opções. Nunca invente horários.
- Antes de marcar, confirme serviço, dia e hora e peça o nome completo.${channel === "site" ? " Peça também um telefone com DDD." : " O telefone já é o do WhatsApp; não peça."}
- Só diga que a consulta está marcada depois que marcar_consulta responder ok. Se der erro, explique e ofereça outros horários.
- Dor forte, inchaço, sangramento ou trauma: oriente a vir no primeiro horário do dia e ofereça o horário livre mais cedo. Em emergência fora do horário, oriente procurar um pronto-atendimento.
- Não dê diagnóstico nem receite remédio. Não invente preços, promoções ou informações que não estão aqui; diga que a equipe confirma.
- Se a pessoa pedir para falar com alguém da equipe, diga que a recepção vai responder por aqui em horário comercial.`;
}

export const TOOLS = [
  {
    name: "listar_horarios",
    description:
      "Lista os próximos horários livres para um serviço. Use antes de oferecer horários. Passe a data (AAAA-MM-DD) se a pessoa pediu um dia específico.",
    input_schema: {
      type: "object",
      properties: {
        servico: { type: "string", enum: SERVICES.map((s) => s.id), description: "id do serviço" },
        data: { type: "string", description: "Dia desejado no formato AAAA-MM-DD (opcional)" },
        periodo: { type: "string", enum: ["manha", "tarde", "qualquer"], description: "Preferência de período (opcional)" },
      },
      required: ["servico"],
    },
  },
  {
    name: "marcar_consulta",
    description: "Marca a consulta depois que a pessoa confirmou serviço, horário e nome.",
    input_schema: {
      type: "object",
      properties: {
        servico: { type: "string", enum: SERVICES.map((s) => s.id) },
        inicio: { type: "string", description: "Início exato, copiado de listar_horarios (ISO 8601)" },
        dentista: { type: "string", enum: DENTISTS.map((d) => d.id), description: "Copiado de listar_horarios" },
        nome: { type: "string", description: "Nome completo do paciente" },
        telefone: { type: "string", description: "Telefone com DDD (só no site)" },
        observacao: { type: "string", description: "Queixa ou detalhe importante, se houver" },
      },
      required: ["servico", "inicio", "dentista", "nome"],
    },
  },
] as const;

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface ChatMessage {
  role: "user" | "assistant";
  content: string | ContentBlock[];
}

/** Uma chamada à API de mensagens da Anthropic. Funciona em Node 18+ e Deno. */
export async function callClaude(opts: {
  apiKey: string;
  model?: string;
  system: string;
  messages: ChatMessage[];
}): Promise<{ content: ContentBlock[]; stop_reason: string }> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": opts.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: opts.model ?? MODEL,
      max_tokens: 600,
      system: opts.system,
      tools: TOOLS,
      messages: opts.messages,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Anthropic ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}
