import type {Board, CarouselContent, ItemPlacement} from '@bible-center/core';
import type {BoardItems, ChildContent, ItemContent, PlacedItem, SlotItem, StoredItem} from '@/firebase/boardItems';
import type {PreparedPhoto} from './photoFile';

import {useEffect, useRef, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {
  addItem,
  deleteItem,
  getPhotoBytes,
  isSlotItem,
  listItems,
  newItemId,
  saveItem,
  savePlacement as writePlacement,
} from '@/firebase/boardItems';

import {getBoard} from '@/firebase/boards';
import {deletePhotoFile, uploadPhoto} from '@/firebase/photos';
import {childrenIn} from './itemWords';
import {photoKey} from './usePhotoFile';

const NO_ITEMS: BoardItems = {placed: [], slots: []};
const NO_PLACED: PlacedItem[] = [];
const NO_SLOTS: SlotItem[] = [];

/** How long the board waits after the last arrow key before saving where an item went. */
const KEY_SAVE_DELAY_MS = 600;

/** An item in the carousel form, saved or not. A photo newly chosen for it comes with its file. */
export interface ChildDraft {
  id: string;
  tags: string[];
  content: ChildContent;
  photo?: PreparedPhoto;
}

export function boardKey(boardId: string) {
  return ['board', boardId] as const;
}

function itemsKey(boardId: string) {
  return ['board', boardId, 'items'] as const;
}

function photoBytesKey(uid: string) {
  return ['photoBytes', uid] as const;
}

/** Items top to bottom, then left to right, so Tab reaches them in reading order. */
function inReadingOrder(items: PlacedItem[]): PlacedItem[] {
  return [...items].sort((a, b) => a.y - b.y || a.x - b.x);
}

function photoBytesOf(item: StoredItem | null): number {
  return item?.kind === 'photo' ? item.bytes : 0;
}

/** The items with one put in, or put in place of the one with its id. */
function withItem(items: BoardItems, item: StoredItem): BoardItems {
  if (isSlotItem(item)) {
    return {...items, slots: [...items.slots.filter(({id}) => id !== item.id), item]};
  }

  const has = items.placed.some(({id}) => id === item.id);

  return {
    ...items,
    placed: has ? items.placed.map((placed) => (placed.id === item.id ? item : placed)) : [...items.placed, item],
  };
}

function withoutItem(items: BoardItems, itemId: string): BoardItems {
  return {placed: items.placed.filter(({id}) => id !== itemId), slots: items.slots.filter(({id}) => id !== itemId)};
}

/** What a carousel's item holds, without where it sits. */
function childContentOf(slot: SlotItem): ChildContent {
  const {id: _id, tags: _tags, carouselId: _carouselId, position: _position, ...content} = slot;

  return content;
}

function isUnchanged(saved: SlotItem, draft: ChildDraft, position: number): boolean {
  return (
    !draft.photo &&
    saved.position === position &&
    JSON.stringify(saved.tags) === JSON.stringify(draft.tags) &&
    JSON.stringify(childContentOf(saved)) === JSON.stringify(draft.content)
  );
}

/**
 * A board and its items, and the ways to change them. Moving and resizing show at once and save in the
 * background; adding, editing and deleting resolve once saved, so their forms can say if they could not be.
 */
export function useBoard(boardId: string) {
  const queryClient = useQueryClient();
  const [hasSaveError, setHasSaveError] = useState(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  /** Moves being written now. */
  const saving = useRef(0);
  const board = useQuery({
    queryKey: boardKey(boardId),
    queryFn: () => getBoard(boardId),
    staleTime: 0,
    // Being offline counts as a failure here (see fetchFromServer), so give a brief one time to pass.
    retry: 4,
  });
  const uid = board.data?.ownerId ?? '';
  const items = useQuery({
    queryKey: itemsKey(boardId),
    queryFn: () => listItems(boardId),
    enabled: Boolean(board.data),
    refetchOnMount: 'always',
    retry: 4,
  });
  const photoBytes = useQuery({
    queryKey: photoBytesKey(uid),
    queryFn: () => getPhotoBytes(uid),
    enabled: Boolean(uid),
    staleTime: 0,
  });

  function itemsNow(): BoardItems {
    return queryClient.getQueryData<BoardItems>(itemsKey(boardId)) ?? NO_ITEMS;
  }

  function setItems(change: (items: BoardItems) => BoardItems) {
    queryClient.setQueryData<BoardItems>(itemsKey(boardId), (current) => change(current ?? NO_ITEMS));
  }

  function countItems(by: number) {
    queryClient.setQueryData<Board | null>(boardKey(boardId), (current) =>
      current ? {...current, itemCount: current.itemCount + by} : current,
    );
  }

  function countPhotoBytes(by: number) {
    if (by !== 0) {
      queryClient.setQueryData<number>(photoBytesKey(uid), (current) => Math.max(0, (current ?? 0) + by));
    }
  }

  const place = useMutation({
    mutationFn: async ({id, placement}: {id: string; placement: ItemPlacement}) => {
      saving.current += 1;

      try {
        await writePlacement(boardId, id, placement);
      } finally {
        saving.current -= 1;
      }
    },
    onError: () => {
      setHasSaveError(true);
      void queryClient.invalidateQueries({queryKey: itemsKey(boardId)});
    },
  });
  // Every other change goes through here, so a refusal for a blocked account is noticed (see MutationCache).
  const write = useMutation({mutationFn: (run: () => Promise<void>) => run()});

  /** Writes a new item, then a photo's file, deleting the item again if the file cannot be stored. */
  async function put(item: StoredItem, photo?: PreparedPhoto) {
    await addItem(uid, boardId, item);
    countItems(1);
    countPhotoBytes(photoBytesOf(item));

    if (photo) {
      try {
        await uploadPhoto(boardId, item.id, photo.file, photo.contentType);
      } catch (error) {
        await deleteItem(uid, boardId, item).then(
          () => {
            countItems(-1);
            countPhotoBytes(-photoBytesOf(item));
          },
          // The item stays without its file; show it, so it can be deleted.
          () => setItems((current) => withItem(current, item)),
        );
        throw error;
      }

      queryClient.setQueryData(photoKey(boardId, item.id), photo.file);
    }

    setItems((current) => withItem(current, item));
  }

  /** Saves an item's change, then a new photo's file, putting the item back as it was if the file cannot be stored. */
  async function change(before: StoredItem, after: StoredItem, photo?: PreparedPhoto) {
    await saveItem(uid, boardId, before, after);
    countPhotoBytes(photoBytesOf(after) - photoBytesOf(before));

    if (photo) {
      try {
        await uploadPhoto(boardId, after.id, photo.file, photo.contentType);
      } catch (error) {
        await saveItem(uid, boardId, after, before).then(
          () => countPhotoBytes(photoBytesOf(before) - photoBytesOf(after)),
          () => setItems((current) => withItem(current, after)),
        );
        throw error;
      }

      queryClient.setQueryData(photoKey(boardId, after.id), photo.file);
    }

    setItems((current) => withItem(current, after));
  }

  async function drop(item: StoredItem) {
    clearTimeout(timers.current.get(item.id));
    timers.current.delete(item.id);
    await deleteItem(uid, boardId, item);
    countItems(-1);
    countPhotoBytes(-photoBytesOf(item));
    setItems((current) => withoutItem(current, item.id));

    if (item.kind === 'photo') {
      await deletePhotoFile(boardId, item.id);
      queryClient.removeQueries({queryKey: photoKey(boardId, item.id)});
    }
  }

  /** Saves where an item is now, after `delay` ms with no further change to it. */
  function savePlacement(id: string, delay = 0) {
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => {
        timers.current.delete(id);
        const item = itemsNow().placed.find((candidate) => candidate.id === id);

        if (item) {
          place.mutate({id, placement: item});
        }
      }, delay),
    );
  }

  // Leaving the site before a move is written would lose it, so the browser asks first.
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (timers.current.size > 0 || saving.current > 0) {
        event.preventDefault();
      }
    }

    window.addEventListener('beforeunload', onBeforeUnload);

    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // A move still waiting to save is saved on leaving the board for another page.
  useEffect(() => {
    const pending = timers.current;

    return () => {
      for (const [id, timer] of pending) {
        clearTimeout(timer);
        const item = queryClient
          .getQueryData<BoardItems>(itemsKey(boardId))
          ?.placed.find((candidate) => candidate.id === id);

        if (item) {
          void writePlacement(boardId, id, item).catch(() => undefined);
        }
      }
    };
  }, [boardId, queryClient]);

  return {
    board: board.data,
    isLoading: board.isLoading || (Boolean(board.data) && items.isLoading),
    hasLoadError: board.isError || items.isError,
    reload: () => void (board.isError ? board.refetch() : items.refetch()),
    /** The items on the board itself, in reading order. */
    items: items.data ? inReadingOrder(items.data.placed) : NO_PLACED,
    /** The items in its carousels; `childrenIn` puts one carousel's in order. */
    slots: items.data?.slots ?? NO_SLOTS,
    /** The size of the owner's photos across all their boards, once read. */
    photoBytes: photoBytes.data,
    /** The last background save failed; the items have been read again. */
    hasSaveError,
    dismissSaveError: () => setHasSaveError(false),
    /** A new item's id, known before it is saved. */
    newItemId: () => newItemId(boardId),
    /**
     * Shows an item somewhere else or at another size, without saving it yet. Given a function, works from the item
     * as it is now, since keys pressed quickly come before the board shows the last one.
     */
    moveLocally: (id: string, placement: Partial<ItemPlacement> | ((item: PlacedItem) => Partial<ItemPlacement>)) => {
      setItems((current) => ({
        ...current,
        placed: current.placed.map((item) =>
          item.id === id ? {...item, ...(typeof placement === 'function' ? placement(item) : placement)} : item,
        ),
      }));
    },
    savePlacement,
    /** Saves an arrow key's move once the keys stop. */
    savePlacementSoon: (id: string) => savePlacement(id, KEY_SAVE_DELAY_MS),
    /** Adds an item and resolves with it, or rejects if it could not be saved. */
    async add(content: ItemContent, tags: string[], placement: ItemPlacement, photo?: PreparedPhoto) {
      const item = {id: newItemId(boardId), tags, ...content, ...placement} as PlacedItem;

      await write.mutateAsync(() => put(item, photo));

      return item;
    },
    async edit(item: PlacedItem, content: ItemContent, tags: string[], photo?: PreparedPhoto) {
      await write.mutateAsync(() => change(item, {...item, ...content, tags} as PlacedItem, photo));
    },
    /** Deletes an item; a carousel's items go first, one write each, as the rules require. */
    async remove(item: PlacedItem) {
      await write.mutateAsync(async () => {
        if (item.kind === 'carousel') {
          for (const child of childrenIn(itemsNow().slots, item.id)) {
            await drop(child);
          }
        }

        await drop(item);
      });
    },
    /**
     * Saves a carousel and what is in it, adding the carousel first if it is new. Each item added, changed or taken
     * out is its own write, so a failure partway leaves what was saved, and saving again carries on from there.
     */
    async saveCarousel(carousel: PlacedItem & CarouselContent, children: readonly ChildDraft[]) {
      await write.mutateAsync(async () => {
        const saved = itemsNow().placed.find(({id}) => id === carousel.id);

        if (!saved) {
          await put({...carousel, tags: []});
        } else if (saved.kind === 'carousel' && saved.title !== carousel.title) {
          await change(saved, {...saved, title: carousel.title});
        }

        const before = childrenIn(itemsNow().slots, carousel.id);
        const keep = new Set(children.map(({id}) => id));

        // Taken out first, so they make room for those added.
        for (const child of before.filter(({id}) => !keep.has(id))) {
          await drop(child);
        }

        for (const [position, draft] of children.entries()) {
          const old = before.find(({id}) => id === draft.id);
          const slot = {
            id: draft.id,
            tags: draft.tags,
            ...draft.content,
            carouselId: carousel.id,
            position,
          } as SlotItem;

          if (!old) {
            await put(slot, draft.photo);
          } else if (!isUnchanged(old, draft, position)) {
            await change(old, slot, draft.photo);
          }
        }
      });
    },
  };
}

export type BoardState = ReturnType<typeof useBoard>;
