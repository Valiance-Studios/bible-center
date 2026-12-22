import {isBoardTitle, isTag, normalizeBoardTitle, normalizeTag, photoPath, VIDEO_ID_PATTERNS} from '../src/boards';

import {describe, expect, it} from 'vite-plus/test';

describe('board titles', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeBoardTitle('  Psalm   23 study ')).toBe('Psalm 23 study');
  });

  it('accepts 1 to 80 characters', () => {
    expect(isBoardTitle('')).toBe(false);
    expect(isBoardTitle('x'.repeat(80))).toBe(true);
    expect(isBoardTitle('x'.repeat(81))).toBe(false);
  });
});

describe('tags', () => {
  it('saves them lowercase, trimmed, without a leading #', () => {
    expect(normalizeTag('  #Quiet   Waters ')).toBe('quiet waters');
    expect(normalizeTag('##rest')).toBe('rest');
    expect(normalizeTag('rest|water')).toBe('rest water');
  });

  it('accepts 1 to 30 characters', () => {
    expect(isTag(normalizeTag('#'))).toBe(false);
    expect(isTag('x'.repeat(30))).toBe(true);
    expect(isTag('x'.repeat(31))).toBe(false);
  });
});

describe('photoPath', () => {
  it('puts each photo under its board', () => {
    expect(photoPath('b1', 'i1')).toBe('boards/b1/i1');
  });
});

describe('VIDEO_ID_PATTERNS', () => {
  it('matches each provider’s ids and nothing that could change an embed’s address', () => {
    expect(VIDEO_ID_PATTERNS.youtube.test('dQw4w9WgXcQ')).toBe(true);
    expect(VIDEO_ID_PATTERNS.youtube.test('dQw4w9WgXc/')).toBe(false);
    expect(VIDEO_ID_PATTERNS.vimeo.test('76979871')).toBe(true);
    expect(VIDEO_ID_PATTERNS.vimeo.test('76979871?x=1')).toBe(false);
    expect(VIDEO_ID_PATTERNS.facebook.test('10153231379946729')).toBe(true);
    expect(VIDEO_ID_PATTERNS.facebook.test('../plugins')).toBe(false);
  });
});
