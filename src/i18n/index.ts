import { en, type MessageKey } from './en';
import { hi } from './hi';
import { te } from './te';
import { ur } from './ur';

export type { MessageKey };

export const LANGS = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు', ur: 'اردو' } as const;
export type Lang = keyof typeof LANGS;

export const messages: Record<Lang, Record<MessageKey, string>> = { en, hi, te, ur };

export function translate(
  lang: Lang,
  key: MessageKey,
  vars?: Record<string, string | number>
): string {
  const text = messages[lang][key];
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m)) : text;
}
