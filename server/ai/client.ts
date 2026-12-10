import { GoogleGenAI } from '@google/genai';

const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export function resolveGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GEMINI_MODEL;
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
      location: process.env.GOOGLE_CLOUD_LOCATION?.trim() || 'us-central1',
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
