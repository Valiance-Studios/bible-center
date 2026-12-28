import type {LinkTargets} from '../useLinkedBoards';
import type {PlacementChange} from '../placedItems';
import type {PhotoLoader} from '../usePhotoFile';
import type {SampleBoard} from './sampleBoards';

import {useState} from 'react';
import {inReadingOrder, withPlacement} from '../placedItems';
import {SAMPLE_BOARDS} from './sampleBoards';

/** What the sample boards' links open: each other. */
export const SAMPLE_LINKS: LinkTargets = {
  titles: new Map([...SAMPLE_BOARDS.values()].map(({id, title}) => [id, title])),
  targetOf(boardId) {
    const sample = SAMPLE_BOARDS.get(boardId);

    return sample ? {sample} : {problem: 'deleted'};
  },
};

/** Reads a sample board's photo from the app's own files. */
export const loadSamplePhoto: PhotoLoader = async (boardId, itemId) => {
  const file = SAMPLE_BOARDS.get(boardId)?.photos.get(itemId);

  if (!file) {
    throw new Error(`The sample board has no photo for ${itemId}.`);
  }

  const response = await fetch(file);

  if (!response.ok) {
    throw new Error(`Could not load the sample photo ${itemId}: ${response.status}`);
  }

  return response.blob();
};

/** A sample board as someone tries it: its items move and resize, only on this page and until they leave it. */
export function useSampleBoard(sample: SampleBoard) {
  const [placed, setPlaced] = useState(sample.items.placed);

  return {
    items: inReadingOrder(placed),
    slots: sample.items.slots,
    hasChanged: placed !== sample.items.placed,
    place: (id: string, change: PlacementChange) => setPlaced((current) => withPlacement(current, id, change)),
    /** Puts every item back where it started. */
    reset: () => setPlaced(sample.items.placed),
  };
}
