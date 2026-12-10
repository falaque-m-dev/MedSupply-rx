import type { DecisionProposal, NetworkSnapshot } from '../../shared/types.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ctorOptions: Array<Record<string, unknown>> = [];
const generateContent = vi.fn();

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: vi.fn(function (this: { models: unknown }, opts: Record<string, unknown>) {
      ctorOptions.push(opts);
      this.models = { generateContent };
    }),
  };
});

const { getGeminiClient } = await import('../ai/client.ts');
const { explainProposalWithAI, askSupplyCopilot } = await import('../ai/geminiService.ts');
const { getStore } = await import('../middleware/sessionStore.ts');

const ENV_KEYS = [
  'GEMINI_API_KEY',
  'GEMINI_BASE_URL',
  'GOOGLE_GENAI_USE_VERTEXAI',
  'GOOGLE_CLOUD_PROJECT',
  'GOOGLE_CLOUD_LOCATION',
] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  ctorOptions.length = 0;
  generateContent.mockReset();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe('Google AI provider selection', () => {
  it('returns null (deterministic rules) when nothing is configured', () => {
    expect(getGeminiClient()).toBeNull();
    expect(ctorOptions).toHaveLength(0);
  });

  it('uses the Gemini API key client first and forwards GEMINI_BASE_URL', () => {
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_BASE_URL = ' https://relay.example.test ';
    process.env.GOOGLE_GENAI_USE_VERTEXAI = 'true';
    process.env.GOOGLE_CLOUD_PROJECT = 'proj';
    expect(getGeminiClient()).not.toBeNull();
    const opts = ctorOptions[0] as { apiKey?: string; vertexai?: boolean; httpOptions: { baseUrl?: string } };
    expect(opts.apiKey).toBe('test-key');
    expect(opts.vertexai).toBeUndefined();
    expect(opts.httpOptions.baseUrl).toBe('https://relay.example.test');
  });

  it('falls back to Vertex AI (ADC / service account) when no API key is set', () => {
    process.env.GOOGLE_GENAI_USE_VERTEXAI = 'true';
    process.env.GOOGLE_CLOUD_PROJECT = 'my-project';
    process.env.GOOGLE_CLOUD_LOCATION = 'asia-south1';
    expect(getGeminiClient()).not.toBeNull();
    const opts = ctorOptions[0] as Record<string, unknown>;
    expect(opts.vertexai).toBe(true);
    expect(opts.project).toBe('my-project');
    expect(opts.location).toBe('asia-south1');
    expect(opts.apiKey).toBeUndefined();
  });

  it('does not enable Vertex AI without a project id', () => {
    process.env.GOOGLE_GENAI_USE_VERTEXAI = 'true';
    expect(getGeminiClient()).toBeNull();
  });

  it('treats the placeholder key as unset', () => {
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    expect(getGeminiClient()).toBeNull();
  });
});

describe('explain and copilot use the response cache; failures are not cached', () => {
  let snapshot: NetworkSnapshot;
  let proposal: DecisionProposal;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key';
    snapshot = getStore({ header: () => undefined } as never).reset();
    proposal = snapshot.proposals[0];
  });

  it('calls the model once for repeated identical explain requests', async () => {
    generateContent.mockResolvedValue({ text: 'cached explanation ' + Math.random() });
    const first = await explainProposalWithAI(proposal);
    const second = await explainProposalWithAI(proposal);
    expect(second).toBe(first);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('calls the model once for repeated identical copilot questions', async () => {
    generateContent.mockResolvedValue({ text: 'copilot answer ' + Math.random() });
    const q = 'Which hospital is closest to a stockout? ' + Math.random();
    const first = await askSupplyCopilot(q, snapshot);
    const second = await askSupplyCopilot(q, snapshot);
    expect(second).toBe(first);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('does not cache the deterministic fallback after an upstream error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    generateContent.mockRejectedValue(new Error('upstream down'));
    const q = 'Error path question ' + Math.random();
    await askSupplyCopilot(q, snapshot);
    await askSupplyCopilot(q, snapshot);
    expect(generateContent).toHaveBeenCalledTimes(4);
  });
});
