import type {CanvasView, Size} from './canvasView';

import {useEffect, useState} from 'react';
import {START_VIEW, zoomAround} from './canvasView';

/**
 * The board's pan and zoom, and its viewport element. Scrolling pans; with Ctrl or ⌘ held, or pinching a trackpad,
 * it zooms around the pointer. It starts at `start`.
 */
export function useCanvasView(start: CanvasView = START_VIEW) {
  const [view, setView] = useState<CanvasView>(start);
  // Kept as state, so the wheel listener follows the viewport if it appears after the board loads.
  const [viewport, setViewport] = useState<HTMLElement | null>(null);

  // React listens for wheel events passively, so the page itself would zoom; listen here to keep it on the board.
  useEffect(() => {
    if (!viewport) {
      return;
    }

    const element = viewport;

    function onWheel(event: WheelEvent) {
      event.preventDefault();

      if (event.ctrlKey || event.metaKey) {
        const rect = element.getBoundingClientRect();

        setView((current) =>
          zoomAround(
            current,
            current.zoom * Math.exp(-event.deltaY * 0.01),
            event.clientX - rect.left,
            event.clientY - rect.top,
          ),
        );
      } else {
        setView((current) => ({...current, pan: {x: current.pan.x - event.deltaX, y: current.pan.y - event.deltaY}}));
      }
    }

    viewport.addEventListener('wheel', onWheel, {passive: false});

    return () => viewport.removeEventListener('wheel', onWheel);
  }, [viewport]);

  function viewportSize(): Size {
    return viewport ? {w: viewport.clientWidth, h: viewport.clientHeight} : {w: 1280, h: 790};
  }

  return {
    view,
    setView,
    /** Pass as the viewport element's `ref`. */
    viewportRef: setViewport,
    viewportSize,
    /** Zooms by `factor` around the middle of the view. */
    zoomBy: (factor: number) => {
      const {w, h} = viewportSize();

      setView((current) => zoomAround(current, current.zoom * factor, w / 2, h / 2));
    },
  };
}
