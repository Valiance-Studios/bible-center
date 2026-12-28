import type {QueryClient} from '@tanstack/react-query';
import type {TranslationProvider} from '@/bible/translations';
import type {ChildContent, PlacedItem, SlotItem} from '@/firebase/boardItems';
import type {PhotoLoader} from '../usePhotoFile';

import {referenceOf} from '@bible-center/core';
import {chapterQuery} from '@/bible/queries';
import {childrenIn} from '../itemWords';
import {photoQuery} from '../usePhotoFile';

/** How a whole board is printed: as it looks, on one page, or item by item, on as many as it takes. */
export type PrintLayout = 'picture' | 'list';

/** What is printed: the whole board, or one item from it. */
export type PrintSubject = {layout: PrintLayout; item?: undefined} | {item: PlacedItem};

/** What a board has to print. */
export interface PrintSource {
  boardId: string;
  items: readonly PlacedItem[];
  slots: readonly SlotItem[];
  /** Which item each carousel shows, by its place in it; the first if not set. */
  carouselIndexes: Readonly<Record<string, number>>;
  translation: TranslationProvider;
}

/** What has to be read before an item can print. */
export type LoadedKind = 'photo' | 'verse';

type Content = {id: string} & ChildContent;

/** Every photo, video, text and verse that will be on paper. A picture shows only the open item of a carousel. */
export function printedContents(source: PrintSource, subject: PrintSubject): Content[] {
  return (subject.item ? [subject.item] : source.items).flatMap((item): Content[] => {
    if (item.kind === 'boardLink') {
      return [];
    }

    if (item.kind !== 'carousel') {
      return [item];
    }

    const children = childrenIn(source.slots, item.id);
    const index = source.carouselIndexes[item.id] ?? 0;

    return subject.item || subject.layout === 'list' ? children : children.slice(index, index + 1);
  });
}

/** Reads what the items show, and resolves with the kind of each that could not be read. */
export async function loadContents(
  contents: readonly Content[],
  {boardId, translation}: PrintSource,
  queryClient: QueryClient,
  loadPhoto: PhotoLoader,
): Promise<LoadedKind[]> {
  async function load(content: Content): Promise<unknown> {
    // Read even when the browser says it is offline, so that it fails rather than waits.
    const networkMode = 'always';

    if (content.kind === 'photo') {
      return queryClient.ensureQueryData({...photoQuery(loadPhoto, boardId, content.id), networkMode});
    }

    const reference = content.kind === 'verse' ? referenceOf(content) : null;

    return reference
      ? queryClient.ensureQueryData({
          ...chapterQuery(translation, {book: reference.book, chapter: reference.startChapter}),
          networkMode,
          retry: 1,
        })
      : null;
  }

  const results = await Promise.allSettled(contents.map(load));

  return contents.flatMap(({kind}, index) =>
    results[index]?.status === 'rejected' && (kind === 'photo' || kind === 'verse') ? [kind] : [],
  );
}

function counted(count: number, name: LoadedKind): string[] {
  return count === 0 ? [] : [`${count} ${name}${count === 1 ? '' : 's'}`];
}

/** Says what could not be read, such as "1 photo and 2 verses could not be loaded." */
export function missingText(missing: readonly LoadedKind[]): string {
  const photos = missing.filter((kind) => kind === 'photo').length;
  const names = [...counted(photos, 'photo'), ...counted(missing.length - photos, 'verse')];

  return `${names.join(' and ')} could not be loaded.`;
}
