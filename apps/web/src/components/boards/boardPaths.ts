export const BOARDS_PATH = '/boards';

/** The route of a board's own page. */
export const BOARD_PATH = `${BOARDS_PATH}/:boardId`;

/** The board's own page. */
export function boardPath(boardId: string): string {
  return `${BOARDS_PATH}/${boardId}`;
}
