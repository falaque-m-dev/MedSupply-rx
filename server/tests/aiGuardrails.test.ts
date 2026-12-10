import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const generateContent = vi.fn();

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();
  return {
    ...actual,
    GoogleGenAI: vi.fn(function (this: { models: unknown }) {
      this.models = { generateContent };
    }),
  };
});

const { askSupplyCopilot } = await import('../ai/geminiService.ts');
const { parseClinicalContextSignal } = await import('../ai/signalParser.ts');
const { SupplyStateStore } = await import('../engine/stateStore.ts');

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_FALLBACK_MODEL;
  generateContent.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  delete process.env.GEMINI_API_KEY;
  vi.restoreAllMocks();
});

describe('AI speed and guardrail settings', () => {
  it('caps output, lowers temperature and limits thinking on every call', async () => {
    generateContent.mockResolvedValue({ text: 'Ceftriaxone at Old City PHC has 3.6 days left.' });
    const snap = new SupplyStateStore().getSnapshot();
    await askSupplyCopilot('speed config check ' + Math.random(), snap);
    const call = generateContent.mock.calls[0][0];
    expect(call.model).toBe('gemini-3.5-flash');
    expect(call.config.maxOutputTokens).toBeLessThanOrEqual(700);
    expect(call.config.temperature).toBeLessThanOrEqual(0.3);
    expect(call.config.thinkingConfig.thinkingLevel).toBeDefined();
    expect(call.config.systemInstruction).toMatch(/decline/i);
    expect(call.config.systemInstruction).toMatch(/untrusted/i);
  });

  it('retries on the fallback model when the primary fails', async () => {
    generateContent.mockRejectedValueOnce(Object.assign(new Error('busy'), { status: 503 }));
    generateContent.mockResolvedValueOnce({ text: 'Answer from the lite model.' });
    const snap = new SupplyStateStore().getSnapshot();
    const answer = await askSupplyCopilot('fallback model check ' + Math.random(), snap);
    expect(answer).toBe('Answer from the lite model.');
    expect(generateContent.mock.calls.map((c) => c[0].model)).toEqual([
      'gemini-3.5-flash',
      'gemini-3.5-flash-lite',
    ]);
  });

  it('uses the deterministic answer when every model fails', async () => {
    generateContent.mockRejectedValue(new Error('down'));
    const snap = new SupplyStateStore().getSnapshot();
    const answer = await askSupplyCopilot('all models down ' + Math.random(), snap);
    expect(answer).toMatch(/Live Snapshot/);
  });

  it('clamps model output into safe ranges and rejects unknown facilities', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({
        title: 'Big surge',
        category: 'made_up',
        facilityId: 'fac-does-not-exist',
        demandMultiplier: 99,
        leadTimeBufferDays: 400,
        rationale: 'x',
      }),
    });
    const snap = new SupplyStateStore().getSnapshot();
    const signal = await parseClinicalContextSignal('Large dengue surge somewhere', snap.facilities);
    expect(signal.demandMultiplier).toBe(3);
    expect(signal.leadTimeBufferDays).toBe(10);
    expect(signal.category).toBe('all');
    expect(signal.facilityId).toBe('all');
  });
});
