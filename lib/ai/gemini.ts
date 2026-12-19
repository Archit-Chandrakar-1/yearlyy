// Responsibility: the only module that talks to the Gemini API.
import "server-only";
import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import { notImplemented } from "@/lib/api-response";

// Alias for the current Flash model. Pin a specific version if output needs to stay stable.
export const GEMINI_MODEL = "gemini-flash-latest";

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ apiKey });
}

/** Sends a prompt and returns a reply validated against `schema`. */
export async function generateStructured<Schema extends z.ZodType>(
  _prompt: string,
  _schema: Schema,
): Promise<z.infer<Schema>> {
  throw notImplemented("Gemini structured generation");
}
