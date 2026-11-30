import "server-only";
import { env } from "@/env";

// Google AI Studio (Gemini API) generateContent over plain fetch: no SDK dependency.
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Returns the model's text, or null when there is no key, the call fails, times out, or returns nothing. Never throws. */
export async function generateText(system: string, prompt: string): Promise<string | null> {
  if (!env.GEMINI_API_KEY) return null;
  try {
    const res = await fetch(`${ENDPOINT}/${env.GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 400 },
      }),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
    if (!res.ok) {
      // Status only: the body may echo the request.
      console.error(`[gemini] HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    return text ? text.slice(0, 2000) : null;
  } catch (e) {
    console.error("[gemini] call failed", e instanceof Error ? e.name : "");
    return null;
  }
}
