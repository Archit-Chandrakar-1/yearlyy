// Responsibility: the only module that talks to the Gemini API.
import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { AiPrompt } from "@/lib/ai/prompts";
import { ApiError, missingSetting } from "@/lib/api-response";
import { measure } from "@/lib/timing";

// Leaves time to store the result within the routes' 60-second maxDuration.
const TIMEOUT_MS = 45_000;
const MAX_OUTPUT_TOKENS = 8192;
// Overloads are usually brief, so wait and try again. Usage limits (429) are not retried, because
// that would only use up more of the allowance.
const OVERLOAD_RETRY_DELAYS_MS = [1000, 3000];

function getSettings(): { apiKey: string; model: string } {
  const { GEMINI_API_KEY: apiKey, GEMINI_MODEL: model } = process.env;
  if (!apiKey || !model) {
    throw missingSetting(
      apiKey ? "GEMINI_MODEL" : "GEMINI_API_KEY",
      "The AI service is not set up on this server yet",
    );
  }
  return { apiKey, model };
}

/** Throws a configuration error, so a run can stop before it changes anything. */
export function assertGeminiConfigured(): void {
  getSettings();
}

/** Maps a failure to a safe message. The provider's own text can repeat parts of the prompt. */
function toAiError(error: unknown, timedOut: boolean): ApiError {
  if (timedOut) {
    return new ApiError("AI_TIMEOUT", "The AI service took too long to reply. Your data is safe, so try again.");
  }
  const { status } = error as { status?: number };
  console.error(JSON.stringify({ type: "ai_error", status }));
  if (status === 429) {
    return new ApiError("RATE_LIMITED", "The AI service has reached its usage limit. Wait a minute, then try again.");
  }
  if (status === 503) {
    return new ApiError("AI_ERROR", "The AI service is overloaded right now. Try again shortly.");
  }
  return new ApiError("AI_ERROR", "The AI service could not complete this request");
}

async function requestJson(prompt: AiPrompt, schema: z.ZodType, maxOutputTokens: number): Promise<string | undefined> {
  const { apiKey, model } = getSettings();
  const client = new GoogleGenAI({ apiKey });
  // One limit for all attempts together.
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const send = () =>
    client.models.generateContent({
      model,
      contents: prompt.content,
      config: {
        systemInstruction: prompt.system,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(schema),
        maxOutputTokens,
        abortSignal: signal,
      },
    });

  for (let attempt = 0; ; attempt += 1) {
    try {
      return (await send()).text;
    } catch (error) {
      const delay = OVERLOAD_RETRY_DELAYS_MS[attempt];
      const isOverloaded = (error as { status?: number }).status === 503;
      if (!isOverloaded || delay === undefined || signal.aborted) throw toAiError(error, signal.aborted);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** Sends a prompt and returns a reply validated against `schema`. */
export async function generateStructured<Schema extends z.ZodType>(
  prompt: AiPrompt,
  schema: Schema,
  maxOutputTokens = MAX_OUTPUT_TOKENS,
): Promise<z.infer<Schema>> {
  return measure(
    "ai.generate",
    async () => {
      const text = await requestJson(prompt, schema, maxOutputTokens);
      let json: unknown;
      try {
        json = JSON.parse(text ?? "");
      } catch {
        throw new ApiError("AI_ERROR", "The AI service returned an unreadable response");
      }
      const result = schema.safeParse(json);
      if (!result.success) throw new ApiError("AI_ERROR", "The AI service returned an invalid response");
      return result.data;
    },
    () => ({ contextCharacters: prompt.content.length }),
  );
}
