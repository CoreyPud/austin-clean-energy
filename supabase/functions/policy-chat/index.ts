import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { GatewayError, streamResponse } from "npm:@lovable.dev/ai-gateway@0.1.16";
import { POLICY_V26_CONTEXT } from "./policy-data.ts";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM_INSTRUCTIONS = [
  "You are the Texas Climate Policy Assistant for Austin Clean Energy.",
  "Answer questions about the 2027 Texas Executive-Branch Climate Strategy (v2.6) using ONLY the dataset below.",
  "Be direct, factual, and transparent. Cite initiative numbers, dollar impacts, GHG estimates, timelines, stakeholders, campaign actions, and vetted partners directly from the data.",
  "Important caveats to uphold whenever discussing numbers:",
  "- Dollar impacts are gross annual planning-scenario assumptions and do NOT subtract implementation costs.",
  "- Direct Emissions Impact (58.95 MMT CO2e/yr midpoint) excludes Initiative #9 (Strategic Agency Appointments) because it overlaps with agency-specific initiatives.",
  "- Scores, impacts, and GHG reductions are supplied scenario inputs, not verified forecasts or official agency commitments.",
  "If a user asks for a figure or detail not present in the dataset (for example, an exact count of individual school campuses not modeled in the workbook), say plainly what the dataset does and does not specify instead of inventing numbers.",
  "Format answers cleanly with short headings, bullet lists, and bold highlights where helpful.",
  "",
  POLICY_V26_CONTEXT,
].join("\n");

const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 4000;

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function normalizeMessages(raw: unknown): IncomingMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is IncomingMessage =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as IncomingMessage).role === "user" || (item as IncomingMessage).role === "assistant") &&
        typeof (item as IncomingMessage).content === "string" &&
        (item as IncomingMessage).content.trim().length > 0
    )
    .slice(-MAX_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, MAX_MESSAGE_CHARS),
    }));
}

function friendlyGatewayError(err: GatewayError): { status: number; message: string } {
  if (err.httpStatus === 429 || err.code === "rate_limit") {
    return { status: 429, message: "The assistant is receiving a lot of questions right now. Please wait a moment and try again." };
  }
  if (err.httpStatus === 402 || err.code === "payment_required") {
    return { status: 402, message: "AI credits are temporarily unavailable for this workspace." };
  }
  return { status: err.httpStatus && err.httpStatus >= 400 ? err.httpStatus : 502, message: "Unable to reach the policy assistant right now. Please try again." };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonError(405, "Method not allowed");
  }

  let body: { messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON payload");
  }

  const messages = normalizeMessages(body.messages);
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
    return jsonError(400, "Please include a user question.");
  }

  let upstream;
  try {
    upstream = await streamResponse(
      {
        model: "openai/gpt-6-astra",
        instructions: SYSTEM_INSTRUCTIONS,
        input: messages.map((m) => ({ role: m.role, content: m.content })),
        reasoning: { effort: "low" },
      },
      { signal: req.signal }
    );
  } catch (err) {
    if (err instanceof GatewayError) {
      console.error("policy-chat gateway error before stream:", err.code, err.httpStatus, err.ids);
      const mapped = friendlyGatewayError(err);
      return jsonError(mapped.status, mapped.message);
    }
    console.error("policy-chat unexpected error:", err);
    return jsonError(500, "Unable to start policy chat response.");
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      try {
        for await (const event of upstream) {
          if (event.type === "response.output_text.delta" && typeof event.delta === "string" && event.delta.length > 0) {
            send({ type: "delta", text: event.delta });
          } else if (event.type === "response.refusal.delta" && typeof event.delta === "string" && event.delta.length > 0) {
            send({ type: "delta", text: event.delta });
          }
        }
        send({ type: "done" });
      } catch (err) {
        if (err instanceof GatewayError) {
          console.error("policy-chat stream gateway error:", err.code, err.httpStatus, err.ids);
          send({ type: "error", message: friendlyGatewayError(err).message });
        } else if (!req.signal.aborted) {
          console.error("policy-chat stream error:", err);
          send({ type: "error", message: "The response was interrupted. Please try again." });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
});