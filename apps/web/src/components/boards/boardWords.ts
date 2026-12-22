/** How many items, as in "9 items" or "1 item". */
export function itemCount(count: number): string {
  return count === 1 ? '1 item' : `${count.toLocaleString('en-US')} items`;
}

/** When a board was last edited, as its card says: "today", "December 18", or "December 18, 2025" in another year. */
export function editedOn(date: Date, now: Date): string {
  if (date.toDateString() === now.toDateString()) {
    return 'today';
  }

  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() === now.getFullYear() ? {} : {year: 'numeric'}),
  });
}

/** What deleting a board takes with it, as the question before deleting says. */
export function whatDeletingTakes(items: number, photos: number): string {
  if (items === 0) {
    return 'This board has nothing on it.';
  }

  const withPhotos = photos === 0 ? '' : photos === 1 ? ', with its photo' : `, with its ${photos} photos`;

  return `This deletes the board and its ${itemCount(items)}${withPhotos}.`;
}
