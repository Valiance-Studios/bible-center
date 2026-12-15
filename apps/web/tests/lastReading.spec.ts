import {afterEach, beforeEach, describe, expect, it, vi} from 'vite-plus/test';
import {parseChapterRef} from '@bible-center/core';
import {lastReading, saveLastReading} from '@/bible/lastReading';

const STORAGE_KEY = 'bible-center-last-reading';

describe('lastReading', () => {
  let stored: Map<string, string>;

  beforeEach(() => {
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('is nothing for a new visitor', () => {
    expect(lastReading()).toBeNull();
  });

  it('is the newest chapter saved', () => {
    saveLastReading(parseChapterRef('john', '3')!);
    saveLastReading(parseChapterRef('psalms', '23')!);

    expect(lastReading()).toEqual(parseChapterRef('psalms', '23'));
  });

  it.each(['not json', '"john"', '{}', '{"book":"john","chapter":"99"}', '{"book":5,"chapter":{}}'])(
    'ignores %s in storage',
    (value) => {
      stored.set(STORAGE_KEY, value);

      expect(lastReading()).toBeNull();
    },
  );

  it('does without storage that is turned off', () => {
    const refuse = () => {
      throw new Error('Storage is off');
    };

    vi.stubGlobal('localStorage', {getItem: refuse, setItem: refuse});

    expect(() => saveLastReading(parseChapterRef('john', '3')!)).not.toThrow();
    expect(lastReading()).toBeNull();
  });
});
