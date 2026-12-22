import {describe, expect, it} from 'vite-plus/test';
import {editedOn, itemCount, whatDeletingTakes} from '@/components/boards/boardWords';

describe('board words', () => {
  it('counts items', () => {
    expect(itemCount(1)).toBe('1 item');
    expect(itemCount(0)).toBe('0 items');
    expect(itemCount(1200)).toBe('1,200 items');
  });

  it('says when a board was edited, with the year only for another year', () => {
    const now = new Date(2026, 11, 21, 15, 0);

    expect(editedOn(new Date(2026, 11, 21, 8, 30), now)).toBe('today');
    expect(editedOn(new Date(2026, 11, 18), now)).toBe('December 18');
    expect(editedOn(new Date(2025, 10, 2), now)).toBe('November 2, 2025');
  });

  it('says what deleting a board takes with it', () => {
    expect(whatDeletingTakes(0, 0)).toBe('This board has nothing on it.');
    expect(whatDeletingTakes(9, 0)).toBe('This deletes the board and its 9 items.');
    expect(whatDeletingTakes(9, 1)).toBe('This deletes the board and its 9 items, with its photo.');
    expect(whatDeletingTakes(14, 6)).toBe('This deletes the board and its 14 items, with its 6 photos.');
  });
});
