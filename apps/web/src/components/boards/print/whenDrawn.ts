/** How long to wait for pictures from elsewhere, such as a video's still, before printing without them. */
const PICTURE_WAIT_MS = 8000;

/** Resolves once an element's fonts and pictures can be drawn, or a picture has failed or taken too long. */
export async function whenDrawn(element: HTMLElement): Promise<void> {
  // Laying it out starts any font it needs, so that `fonts.ready` waits for it.
  element.getBoundingClientRect();
  await document.fonts.ready;

  const pictures = [...element.querySelectorAll('img')].map((image) => image.decode());

  await Promise.race([
    Promise.allSettled(pictures),
    new Promise((resolve) => {
      setTimeout(resolve, PICTURE_WAIT_MS);
    }),
  ]);
}
