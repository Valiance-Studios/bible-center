import {beforeEach, describe, expect, it} from 'vite-plus/test';
import {saveDailyVerse, savedDailyVerseFor, updateSavedDailyVerse} from '@/components/verseOfTheDay/savedDailyVerse';

const STORAGE_KEY = 'bible-center-verse-of-the-day';
const lamentations = {startVerse: '25003022', endVerse: '25003023'};

describe('savedDailyVerse', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('has nothing for a date this browser has not read', () => {
    expect(savedDailyVerseFor('2027-03-01')).toBeUndefined();
  });

  it('returns the saved verse for its date only', () => {
    saveDailyVerse('2027-03-01', lamentations);

    expect(savedDailyVerseFor('2027-03-01')).toEqual(lamentations);
    expect(savedDailyVerseFor('2027-03-02')).toBeUndefined();
  });

  it('keeps a date left to the automatic list as null', () => {
    saveDailyVerse('2027-03-01', null);

    expect(savedDailyVerseFor('2027-03-01')).toBeNull();
  });

  it("replaces the previous day's verse", () => {
    saveDailyVerse('2027-03-01', lamentations);
    saveDailyVerse('2027-03-02', null);

    expect(savedDailyVerseFor('2027-03-01')).toBeUndefined();
    expect(savedDailyVerseFor('2027-03-02')).toBeNull();
  });

  it('updates the saved verse only when it is for the same date', () => {
    saveDailyVerse('2027-03-01', null);
    updateSavedDailyVerse('2027-03-05', lamentations);

    expect(savedDailyVerseFor('2027-03-05')).toBeUndefined();

    updateSavedDailyVerse('2027-03-01', lamentations);

    expect(savedDailyVerseFor('2027-03-01')).toEqual(lamentations);
  });

  it('ignores storage it cannot read', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(savedDailyVerseFor('2027-03-01')).toBeUndefined();

    localStorage.setItem(STORAGE_KEY, JSON.stringify({date: '2027-03-01', verse: {startVerse: 'x', endVerse: 1}}));
    expect(savedDailyVerseFor('2027-03-01')).toBeUndefined();
  });
});
