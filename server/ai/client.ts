import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentConfig,
  type GenerateContentParameters,
} from '@google/genai';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';
const DEFAULT_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

export function resolveGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GEMINI_MODEL;
}

export function resolveFallbackModel(): string {
  const configured = process.env.GEMINI_FALLBACK_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_FALLBACK_MODEL;
}

export function getGeminiClient(): GoogleGenAI | null {
  const baseUrl = process.env.GEMINI_BASE_URL?.trim();
  const httpOptions = {
    timeout: 15_000,
    headers: { 'User-Agent': 'medsupply' },
    ...(baseUrl ? { baseUrl } : {}),
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey.trim() !== '' && apiKey !== 'MY_GEMINI_API_KEY') {
    return new GoogleGenAI({ apiKey, httpOptions });
  }

  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  if (process.env.GOOGLE_GENAI_USE_VERTEXAI === 'true' && project) {
    return new GoogleGenAI({
      vertexai: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION?.trim() || 'global',
      httpOptions,
    });
  }

  return null;
}

const MAX_CONCURRENT_AI_CALLS = 12;
let inFlightAiCalls = 0;

export function acquireAiSlot(): boolean {
  if (inFlightAiCalls >= MAX_CONCURRENT_AI_CALLS) {
    return false;
  }
  inFlightAiCalls += 1;
  return true;
}

export function releaseAiSlot(): void {
  inFlightAiCalls = Math.max(0, inFlightAiCalls - 1);
}

export function cleanGeneratedText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

export function cleanMultilineText(value: unknown, fallback: string, maxLength: number): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

export interface FastRequest {
  contents: GenerateContentParameters['contents'];
  config: GenerateContentConfig;
  thinking?: ThinkingLevel;
}

const AI_BUDGET_MS = 15_000;

export async function generateFast(ai: GoogleGenAI, req: FastRequest) {
  const models = [...new Set([resolveGeminiModel(), resolveFallbackModel()])];
  const deadline = Date.now() + AI_BUDGET_MS;
  let lastError: unknown;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      return await ai.models.generateContent({
        model,
        contents: req.contents,
        config: {
          temperature: 0.2,
          thinkingConfig: { thinkingLevel: req.thinking ?? ThinkingLevel.MINIMAL },
          abortSignal: AbortSignal.timeout(remaining),
          ...req.config,
        },
      });
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status ?? 'error';
      if (typeof status === 'number' && [400, 401, 403].includes(status)) break;
      console.warn(`[ai] ${model} failed (${status}); ${model === models[models.length - 1] ? 'using rule-based fallback' : 'trying fallback model'}`);
    }
  }
  throw lastError;
}
