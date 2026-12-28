import type {SearchResult} from './itemWords';

import {useState} from 'react';
import {useMediaQuery} from '@mantine/hooks';
import {centerOn, PHONE_START_VIEW, START_VIEW} from './canvasView';
import {useCanvasView} from './useCanvasView';

/** Matches `$phone-width` in `Board.module.scss`. */
const PHONE_QUERY = '(max-width: 900px)';

/**
 * Looking around a board, whoever's it is: its view, the item selected, which item each carousel shows, and jumping
 * to a search result.
 */
export function useBoardBrowsing() {
  const isPhone = useMediaQuery(PHONE_QUERY, false, {getInitialValueInEffect: false});
  const canvas = useCanvasView(isPhone ? PHONE_START_VIEW : START_VIEW);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [carouselIndexes, setCarouselIndexes] = useState<Record<string, number>>({});

  function showInCarousel(carouselId: string, index: number) {
    setCarouselIndexes((current) => ({...current, [carouselId]: index}));
  }

  return {
    isPhone,
    canvas,
    selectedId,
    setSelectedId,
    carouselIndexes,
    showInCarousel,
    /** Brings a search result into view, opening its carousel at it if it is in one, and gives the item to select. */
    jumpTo(result: SearchResult): string {
      const target = result.carousel ?? result.item;

      if (result.carousel) {
        showInCarousel(result.carousel.id, result.index);
      }

      canvas.setView((view) => centerOn(view, target, canvas.viewportSize()));

      return target.id;
    },
  };
}
