import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../i18n';
import { setLanguage } from '../hooks/useLanguage';
import { setA11yMode } from '../hooks/useA11yMode';
import { PreferencesMenu } from '../components/layout/PreferencesMenu';

beforeEach(() => {
  window.localStorage.clear();
  act(() => {
    setLanguage('en');
    setA11yMode({ highContrast: false, largeText: false });
  });
});

describe('i18n dictionaries', () => {
  it('every English key exists (and is non-empty) in hi, te and ur', () => {
    const keys = Object.keys(messages.en);
    for (const lang of ['hi', 'te', 'ur'] as const) {
      for (const key of keys) {
        expect(messages[lang][key as keyof typeof messages.en], `${lang}.${key}`).toBeTruthy();
      }
      expect(Object.keys(messages[lang]).sort()).toEqual([...keys].sort());
    }
  });

  it('keeps {placeholders} identical across languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const lang of ['hi', 'te', 'ur'] as const) {
      for (const [key, en] of Object.entries(messages.en)) {
        expect(ph(messages[lang][key as keyof typeof messages.en]), `${lang}.${key}`).toBe(ph(en));
      }
    }
  });
});

describe('language state', () => {
  it('sets lang and dir on <html>; only Urdu is right-to-left', () => {
    act(() => setLanguage('ur'));
    expect(document.documentElement.lang).toBe('ur');
    expect(document.documentElement.dir).toBe('rtl');
    act(() => setLanguage('te'));
    expect(document.documentElement.lang).toBe('te');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('persists the choice and restores it on a fresh load', async () => {
    act(() => setLanguage('hi'));
    expect(window.localStorage.getItem('medsupply_lang')).toBe('hi');
    document.documentElement.lang = 'en';
    vi.resetModules();
    await import('../hooks/useLanguage');
    expect(document.documentElement.lang).toBe('hi');
  });
});

describe('accessibility modes', () => {
  it('toggles data attributes on <html> and persists them', () => {
    act(() => setA11yMode({ highContrast: true, largeText: true }));
    expect(document.documentElement.dataset.contrast).toBe('high');
    expect(document.documentElement.dataset.text).toBe('large');
    expect(window.localStorage.getItem('medsupply_contrast')).toBe('high');
    act(() => setA11yMode({ highContrast: false, largeText: false }));
    expect(document.documentElement.dataset.contrast).toBeUndefined();
    expect(document.documentElement.dataset.text).toBeUndefined();
  });
});

describe('PreferencesMenu', () => {
  it('opens, switches language and modes, closes on Escape and restores focus', async () => {
    const user = userEvent.setup();
    render(<PreferencesMenu />);
    const trigger = screen.getByRole('button', { name: 'Preferences' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await user.selectOptions(screen.getByLabelText('Language'), 'ur');
    expect(document.documentElement.dir).toBe('rtl');
    await user.click(screen.getByRole('checkbox', { name: /Large text|بڑا متن/ }));
    expect(document.documentElement.dataset.text).toBe('large');

    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: /Preferences|ترجیحات/ })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /Preferences|ترجیحات/ })).toHaveFocus();
  });
});
