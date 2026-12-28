import type {CarouselItemContent, HighlightColor, ItemPlacement, VideoProvider} from '@bible-center/core';
import type {BoardItems, ItemContent, PlacedItem, SlotItem} from '@/firebase/boardItems';

import goodShepherd from './photos/good-shepherd.webp';
import kingDavid from './photos/king-david.webp';
import lakeNemi from './photos/lake-nemi.webp';
import landscapeWithSheep from './photos/landscape-with-sheep.webp';
import valleyOfTheShadow from './photos/valley-of-the-shadow.webp';
import whiteTablecloth from './photos/white-tablecloth.webp';

/**
 * A board that comes with the app, for everyone to look around and try. It is nobody's: nothing about it is in
 * Firestore or Cloud Storage, so it needs no account and changes to it are never saved.
 */
export interface SampleBoard {
  id: string;
  title: string;
  itemCount: number;
  items: BoardItems;
  /** Each photo's file, by its item's id. */
  photos: ReadonlyMap<string, string>;
}

type Box = [x: number, y: number, w: number, h: number];

/** What an item holds, with a photo's file. */
interface Draft<Content extends ItemContent = ItemContent> {
  content: Content;
  file?: string;
}

interface SampleItem extends Draft {
  id: string;
  box: Box;
  tags: string[];
  /** For a carousel: what is in it, in order. */
  slots?: (Draft<CarouselItemContent> & {tags: string[]})[];
}

function text(color: HighlightColor, ...paragraphs: string[]) {
  return {content: {kind: 'text', color, text: paragraphs.join('\n\n')}} as const;
}

/** A verse, or a range of them, by their ids, such as `19023001` for Psalm 23:1. */
function verses(startVerse: string, endVerse = startVerse) {
  return {content: {kind: 'verse', startVerse, endVerse}} as const;
}

/** A photo that comes with the app. It is not kept for anyone, so it takes none of their storage. */
function photo(file: string, caption: string, alt: string) {
  return {file, content: {kind: 'photo', bytes: 0, contentType: 'image/webp', caption, alt}} as const;
}

function video(provider: VideoProvider, videoId: string, caption: string) {
  return {content: {kind: 'video', provider, videoId, caption}} as const;
}

function linkTo(linkedBoardId: string) {
  return {content: {kind: 'boardLink', linkedBoardId}} as const;
}

function placementOf([x, y, w, h]: Box, z: number): ItemPlacement {
  return {x, y, w, h, z};
}

/** A board of these items, each drawn above those before it. */
function sampleBoard(id: string, title: string, drafts: readonly SampleItem[]): SampleBoard {
  const placed: PlacedItem[] = [];
  const slots: SlotItem[] = [];
  const photos = new Map<string, string>();

  for (const [index, draft] of drafts.entries()) {
    placed.push({id: draft.id, tags: draft.tags, ...draft.content, ...placementOf(draft.box, index + 1)});

    if (draft.file) {
      photos.set(draft.id, draft.file);
    }

    for (const [position, slot] of (draft.slots ?? []).entries()) {
      const slotId = `${draft.id}-${position + 1}`;

      slots.push({id: slotId, tags: slot.tags, ...slot.content, carouselId: draft.id, position});

      if (slot.file) {
        photos.set(slotId, slot.file);
      }
    }
  }

  return {id, title, itemCount: placed.length + slots.length, items: {placed, slots}, photos};
}

const PSALM_23_ID = 'psalm-23';
const DAVID_ID = 'david-the-shepherd';

/**
 * The sample on everyone's Boards page, with at least one item of every kind. The artworks are in the public domain,
 * from the open collections of the museums their captions name.
 */
export const SAMPLE_BOARD = sampleBoard(PSALM_23_ID, 'Psalm 23', [
  {
    id: 'welcome',
    box: [0, 0, 300, 205],
    tags: ['start here'],
    ...text(
      'yellow',
      'Welcome! This is a sample board about Psalm 23.',
      'Drag empty space to look around. Drag an item to move it, or its corner to resize it.',
    ),
  },
  {id: 'rest', box: [0, 235, 340, 290], tags: ['shepherd', 'rest'], ...verses('19023001', '19023003')},
  {
    id: 'good-shepherd',
    box: [370, 0, 290, 445],
    tags: ['shepherd', 'jesus', 'art'],
    ...photo(
      goodShepherd,
      'The Good Shepherd, marble, about 280–290. Cleveland Museum of Art',
      'A marble statue of a young shepherd carrying a sheep across his shoulders',
    ),
  },
  {
    id: 'quiet-waters',
    box: [700, 0, 420, 440],
    tags: [],
    content: {kind: 'carousel', title: 'Quiet waters'},
    slots: [
      {
        tags: ['shepherd', 'water', 'art'],
        ...photo(
          landscapeWithSheep,
          'Harry Thompson, Landscape with Sheep, Picardy. Art Institute of Chicago',
          'Sheep grazing and drinking at the edge of a stream, with a shepherd standing behind them',
        ),
      },
      {
        tags: ['rest', 'water', 'art'],
        ...photo(
          lakeNemi,
          'Camille Corot, Souvenir of the Environs of Lake Nemi, 1865. Art Institute of Chicago',
          'A still pool under dark trees, with pale sky reflected in the water',
        ),
      },
      {tags: ['rest', 'water'], ...verses('19023002')},
      {
        tags: ['rest', 'questions'],
        ...text(
          'blue',
          'Where do you find rest in an ordinary week?',
          'A carousel holds photos, videos, notes and verses in one place. Step through with the arrows below.',
        ),
      },
    ],
  },
  {
    id: 'tags',
    box: [370, 475, 290, 135],
    tags: ['tips'],
    ...text('blue', 'Everything here has tags. Search for rest, water or david to jump to it, even inside a carousel.'),
  },
  {
    id: 'overview',
    box: [700, 470, 420, 300],
    tags: ['psalms', 'overview'],
    ...video('youtube', 'j9phNEaPrv8', 'The book of Psalms, an overview by BibleProject'),
  },
  {
    id: 'to-him',
    box: [0, 555, 340, 150],
    tags: ['david', 'notes'],
    ...text(
      'purple',
      'In verses 1 to 3 David talks about the Lord: “He leads me.” In the valley he turns and talks to Him: “You are with me.”',
    ),
  },
  {
    id: 'valley',
    box: [1160, 0, 440, 400],
    tags: ['valley', 'art'],
    ...photo(
      valleyOfTheShadow,
      'Roger Fenton, The Valley of the Shadow of Death, 1855. Art Institute of Chicago',
      'A bare, stony valley with a rough track running up it under an empty sky',
    ),
  },
  {id: 'comfort', box: [1160, 430, 440, 200], tags: ['valley', 'comfort'], ...verses('19023004')},
  {
    id: 'table',
    box: [1640, 0, 420, 385],
    tags: ['table', 'art'],
    ...photo(
      whiteTablecloth,
      'Jean Siméon Chardin, The White Tablecloth, 1731–32. Art Institute of Chicago',
      'A small table with a white cloth, set with bread, a glass of red wine and a knife',
    ),
  },
  {id: 'goodness', box: [1640, 415, 420, 250], tags: ['table', 'goodness'], ...verses('19023005', '19023006')},
  {id: 'john', box: [0, 735, 340, 150], tags: ['shepherd', 'jesus'], ...verses('43010011')},
  {id: 'david', box: [370, 640, 290, 250], tags: ['david'], ...linkTo(DAVID_ID)},
  {
    id: 'film',
    box: [700, 800, 420, 300],
    tags: ['shepherd', 'film'],
    ...video('vimeo', '102927470', 'Psalm 23, filmed among shepherds and their flocks, by SourceFlix'),
  },
  {
    id: 'links',
    box: [370, 920, 290, 135],
    tags: ['tips'],
    ...text('orange', 'Boards can link to each other. The card above opens a second, smaller board about David.'),
  },
  {
    id: 'questions',
    box: [1160, 660, 440, 190],
    tags: ['questions', 'group'],
    ...text(
      'green',
      'Questions to talk over\n1. Which line of the psalm do you need this week?\n2. What does the shepherd do, and what do the sheep do?\n3. Who has walked through a valley with you?',
    ),
  },
]);

/** The small board that the sample's board link opens. The Boards page does not list it. */
const DAVID_BOARD = sampleBoard(DAVID_ID, 'David the shepherd', [
  {
    id: 'king-david',
    box: [0, 0, 420, 421],
    tags: ['david', 'prayer', 'art'],
    ...photo(
      kingDavid,
      'King David in Prayer, from a Book of Hours, about 1530–35. Cleveland Museum of Art',
      'Two illuminated pages: Latin text with a flowered border, and King David kneeling with his harp beside him',
    ),
  },
  {id: 'youngest', box: [450, 0, 330, 295], tags: ['david', 'shepherd'], ...verses('09016011')},
  {
    id: 'lion-and-bear',
    box: [450, 325, 330, 355],
    tags: ['david', 'shepherd', 'courage'],
    ...verses('09017034', '09017035'),
  },
  {id: 'chosen', box: [810, 0, 330, 320], tags: ['david', 'shepherd', 'king'], ...verses('19078070', '19078072')},
  {
    id: 'note',
    box: [0, 451, 420, 130],
    tags: ['david', 'notes'],
    ...text(
      'yellow',
      'David kept his father’s sheep before he led a nation. When he calls the Lord his shepherd, he knows the work.',
    ),
  },
  {id: 'back', box: [810, 350, 330, 270], tags: ['psalm 23'], ...linkTo(PSALM_23_ID)},
]);

/** Every sample board, by id: the one listed, and those its links open. */
export const SAMPLE_BOARDS: ReadonlyMap<string, SampleBoard> = new Map(
  [SAMPLE_BOARD, DAVID_BOARD].map((board) => [board.id, board]),
);
