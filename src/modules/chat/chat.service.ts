import { GoogleGenAI } from "@google/genai";
import type { Interactions } from "@google/genai";
import env, { gemniEnv } from "../../config/env.js";
import type { AuthUser } from "../../middlewares/authenticate.js";
import { buildSystemInstruction } from "./chatbot.prompt.js";
import { searchListingsForGrounding } from "./chat.tools.js";

const gemni = gemniEnv();
const ai = new GoogleGenAI({ apiKey: gemni.gemini_api_key });

const GEMINI_TIMEOUT_MS = 60_000;

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1_500;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Message + history caps (docs/10 §4.2). */
export const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 10;
const MAX_HISTORY_TURN_LENGTH = 1000;

/** Input rejected before any model call (→ HTTP 400). */
export class ChatValidationError extends Error {
  readonly status = 400;
  readonly code = "VALIDATION_ERROR";
}

/** Gemini/network failure mapped to an honest friendly error (→ HTTP 502). */
export class ChatUpstreamError extends Error {
  readonly status = 502;
  readonly code = "UPSTREAM_ERROR";
}

/** Errors worth retrying: transient upstream/overload failures (503 high demand, 429, network drops). */
const isRetryable = (error: unknown): boolean => {
  if (error instanceof ChatValidationError) return false;
  const err = error as Error & { status?: number };
  return (
    err.status === 503 ||
    err.status === 429 ||
    err.status === 500 ||
    err.name === "InternalServerError" ||
    err.name === "APIConnectionError" ||
    /overload|high demand|unavailable|timeout|rate limit/i.test(err.message ?? "")
  );
};

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatServiceParams {
  message: string;
  /** Optional capped conversation history from the client (backward compatible). */
  history?: unknown;
  /** Database-verified authenticated user (role from MongoDB, never the client). */
  user?: AuthUser;
}

/** Strip control characters but keep newlines and tabs (docs/10 §4.3). */
const stripControlChars = (value: string): string =>
  // eslint-disable-next-line no-control-regex
  value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");

const sanitize = (value: unknown): string =>
  typeof value === "string" ? stripControlChars(value).trim() : "";

/**
 * Validate and cap client-provided history.
 * Invalid entries are dropped (never crash the turn); caps: last 10 turns,
 * 1000 chars each. Malformed input degrades to a single-turn conversation.
 */
const validateHistory = (raw: unknown): ChatTurn[] => {
  if (!Array.isArray(raw)) return [];

  const turns: ChatTurn[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as { role?: unknown; content?: unknown };
    if (candidate.role !== "user" && candidate.role !== "assistant") continue;
    if (typeof candidate.content !== "string") continue;

    const content = sanitize(candidate.content).slice(0, MAX_HISTORY_TURN_LENGTH);
    if (!content) continue;
    turns.push({ role: candidate.role, content });
  }
  return turns.slice(-MAX_HISTORY_TURNS);
};

/**
 * Build the interaction input: plain string for a single turn (existing
 * behavior), structured user/model steps when history is present.
 */
const buildInput = (
  turns: ChatTurn[],
  message: string,
): string | Interactions.Step[] => {
  if (turns.length === 0) return message;

  const steps: Interactions.Step[] = turns.map((turn) =>
    turn.role === "user"
      ? { type: "user_input", content: [{ type: "text", text: turn.content }] }
      : { type: "model_output", content: [{ type: "text", text: turn.content }] },
  );
  steps.push({
    type: "user_input",
    content: [{ type: "text", text: message }],
  });
  return steps;
};

export const chatService = async (
  params: ChatServiceParams,
): Promise<string> => {
  const { message, history, user } = params;

  // 1. Validate + sanitize input (never reaches the model if invalid).
  const cleanMessage = sanitize(message);
  if (!cleanMessage) {
    throw new ChatValidationError("Message is required");
  }
  if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
    throw new ChatValidationError(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
    );
  }

  // 2. Cap conversation history (backward compatible — optional field).
  const turns = validateHistory(history);

  // 3. Server-side grounding: real, public listing rows for this turn.
  const origin = (env.BETTER_AUTH_URL || "").replace(/\/+$/, "");
  const grounding = await searchListingsForGrounding(cleanMessage, origin);

  // 4. Compose the system instruction (business knowledge + role + data).
  const systemInstruction = buildSystemInstruction({
    user,
    grounding,
    origin,
  });

  // 5. Call Gemini through the existing Interactions API (key stays backend).
  //    Retry transient overload errors a couple of times before giving up.
  let interaction;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      interaction = await ai.interactions.create(
        {
          model: gemni.gemini_model,
          input: buildInput(turns, cleanMessage),
          system_instruction: systemInstruction,
        },
        { timeout_ms: GEMINI_TIMEOUT_MS },
      );
      break;
    } catch (error) {
      // Log the cause server-side without message content (privacy, docs/10 §12.2).
      console.error(
        `Gemini interaction failed (attempt ${attempt}/${MAX_ATTEMPTS}):`,
        (error as Error).name,
        (error as Error).message,
      );
      if (attempt < MAX_ATTEMPTS && isRetryable(error)) {
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }
      break;
    }
  }

  if (!interaction) {
    throw new ChatUpstreamError(
      "The assistant is temporarily unavailable. Please try again.",
    );
  }

  const reply = interaction.output_text;
  if (!reply || !reply.trim()) {
    throw new ChatUpstreamError(
      "The assistant returned an empty response. Please try again.",
    );
  }

  return reply;
};
