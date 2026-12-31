import { HttpError } from './errors.js';

export interface Part {
  text?: string;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
  functionResponse?: { id?: string; name: string; response: Record<string, unknown> };
  /** Gemini adds this to its own parts and needs it back unchanged. */
  thoughtSignature?: string;
  thought?: boolean;
}
export interface Content {
  role: 'user' | 'model';
  parts: Part[];
}
export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}
export interface ModelRequest {
  system: string;
  contents: Content[];
  tools?: Tool[];
  /** The model has to use a tool now, so it cannot answer from its head. */
  mustCall?: boolean;
  /** When set, the answer is JSON of this shape. */
  json?: Record<string, unknown>;
}
/** One call to a language model. Tests use a scripted one. */
export type Model = (req: ModelRequest) => Promise<Content>;

/** Takes over when the first model is over its free limit, busy or retired. */
const BACKUP = 'gemini-3.1-flash-lite';

/** Google Gemini over plain HTTP: https://ai.google.dev/api/generate-content */
export function geminiModel(apiKey: string, model = 'gemini-3.5-flash-lite'): Model {
  return async ({ system, contents, tools, mustCall, json }) => {
    let res: Response | null = null;
    // The free models are often busy (503) or stall for a while; asking again usually works.
    for (const [i, name] of [model, BACKUP, BACKUP].entries()) {
      if (i > 0) {
        if (i === 2 && res?.status === 429) break;
        console.warn(`Dobby: ${res?.status ?? 'no answer'}, now asking ${name}`);
        await new Promise((done) => setTimeout(done, 500));
      }
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            ...(tools && { tools: [{ functionDeclarations: tools }] }),
            ...(mustCall && { toolConfig: { functionCallingConfig: { mode: 'ANY' } } }),
            // Both models answer without thinking unless asked to.
            generationConfig: { maxOutputTokens: 4096, thinkingConfig: { thinkingLevel: 'medium' }, ...(json && { responseMimeType: 'application/json', responseSchema: json }) },
          }),
          signal: AbortSignal.timeout(12_000),
        });
      } catch (e) {
        res = null;
        console.error('Gemini did not answer:', (e as Error).message);
      }
      if (res && ![404, 429, 503].includes(res.status)) break;
    }
    if (!res) throw new HttpError(500, 'Dobby could not be reached. Try again in a moment.');
    if (res.status === 503) throw new HttpError(500, 'Dobby is very busy right now. Try again in a minute.');
    if (res.status === 429) throw new HttpError(429, 'Dobby has reached its free limit. Wait a minute and try again. If it still does not work, try again tomorrow.');
    if (!res.ok) {
      console.error('Gemini error', res.status, (await res.text()).slice(0, 500));
      throw new HttpError(500, 'Dobby is not working right now. The rest of the app still works.');
    }
    const body = (await res.json()) as { candidates?: { content?: Content }[] };
    const content = body.candidates?.[0]?.content;
    if (!content?.parts?.length) throw new HttpError(500, 'Dobby could not answer that. Try asking in another way.');
    return { role: 'model', parts: content.parts };
  };
}

export const textOf = (c: Content) => c.parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
export const callsOf = (c: Content) => c.parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
