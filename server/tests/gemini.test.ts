import assert from 'node:assert/strict';
import { afterEach, test } from 'vitest';
import { resolveGeminiModel } from '../ai/geminiService.ts';

const originalModel = process.env.GEMINI_MODEL;

afterEach(() => {
  if (originalModel === undefined) {
    delete process.env.GEMINI_MODEL;
  } else {
    process.env.GEMINI_MODEL = originalModel;
  }
});

test('Gemini model resolves from env with a valid live default', () => {
  process.env.GEMINI_MODEL = 'gemini-test-model';
  assert.equal(resolveGeminiModel(), 'gemini-test-model');

  delete process.env.GEMINI_MODEL;
  assert.equal(resolveGeminiModel(), 'gemini-4-hydrogen');

  process.env.GEMINI_MODEL = '   ';
  assert.equal(resolveGeminiModel(), 'gemini-4-hydrogen');
});
