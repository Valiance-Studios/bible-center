export const BOARDS_PATH = '/boards';

/** The route of a board's own page. */
export const BOARD_PATH = `${BOARDS_PATH}/:boardId`;

/** The route of a sample board, which everyone can open. */
export const SAMPLE_BOARD_PATH = `${BOARDS_PATH}/sample/:sampleId`;

/** A sample board's page. */
export function sampleBoardPath(sampleId: string): string {
  return `${BOARDS_PATH}/sample/${sampleId}`;
}

/** The board's own page. */
export function boardPath(boardId: string): string {
  return `${BOARDS_PATH}/${boardId}`;
}
