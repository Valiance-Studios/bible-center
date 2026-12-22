export const BOARDS_PATH = '/boards';

/** The board's own page. */
export function boardPath(boardId: string): string {
  return `${BOARDS_PATH}/${boardId}`;
}
