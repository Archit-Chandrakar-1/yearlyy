// Responsibility: the only module that talks to the Gemini API.
import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { AiPrompt } from "@/lib/ai/prompts";
import { ApiError } from "@/lib/api-response";
import { measure } from "@/lib/timing";

// Alias for the current Flash model. Pin a specific version if output needs to stay stable.
export const GEMINI_MODEL = "gemini-flash-latest";

// Leaves time to respond within the routes' 60-second maxDuration.
const TIMEOUT_MS = 50_000;

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ apiKey });
}

async function requestJson(prompt: AiPrompt, schema: z.ZodType): Promise<string | undefined> {
  const client = createGeminiClient();
  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt.content,
      config: {
        systemInstruction: prompt.system,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(schema),
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    return response.text;
  } catch (error) {
    // The provider's message is dropped on purpose: it can repeat parts of the prompt.
    if ((error as { status?: number }).status === 429) {
      throw new ApiError("RATE_LIMITED", "The AI service is busy. Try again in a minute.");
    }
    throw new ApiError("AI_ERROR", "The AI service could not complete this request");
  }
}

/** Sends a prompt and returns a reply validated against `schema`. */
export async function generateStructured<Schema extends z.ZodType>(
  prompt: AiPrompt,
  schema: Schema,
): Promise<z.infer<Schema>> {
  return measure(
    "ai.generate",
    async () => {
      const text = await requestJson(prompt, schema);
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
