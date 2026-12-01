import { describe, expect, test } from 'vitest';
import { formatPrivacyPolicyChecklist, privacyPolicyChecklist } from '../src/index.js';

describe('privacyPolicyChecklist', () => {
  test('covers what the policy has to explain', () => {
    const ids = privacyPolicyChecklist().map((check) => check.id);
    expect(ids).toEqual([
      'url',
      'own-policy',
      'data',
      'processing',
      'purposes',
      'deletion',
      'matches-app',
    ]);
  });

  test('returns copies', () => {
    const [first] = privacyPolicyChecklist();
    if (first) first.title = 'changed';
    expect(privacyPolicyChecklist()[0]?.title).not.toBe('changed');
  });

  test('marks what the doctor checks', () => {
    const checked = privacyPolicyChecklist()
      .filter((check) => check.doctor)
      .map((check) => check.id);
    expect(checked).toEqual(['url', 'deletion']);
  });
});

describe('formatPrivacyPolicyChecklist', () => {
  test('lists every item as a manual check, without colors by default', () => {
    const text = formatPrivacyPolicyChecklist();
    for (const check of privacyPolicyChecklist()) {
      expect(text).toContain(`! ${check.title}`);
    }
    expect(text).toContain('not legal text');
    expect(text).not.toContain('\x1b[');
  });

  test('uses the brand green and amber with colors', () => {
    const text = formatPrivacyPolicyChecklist({ color: true });
    expect(text).toContain('\x1b[38;2;43;214;123mPrivacy policy checklist');
    expect(text).toContain('\x1b[38;2;242;169;59m!');
  });

  test('never promises approval or writes policy text', () => {
    const text = formatPrivacyPolicyChecklist().toLowerCase();
    expect(text).not.toMatch(/guarantee|will be approved|we collect/);
  });
});
