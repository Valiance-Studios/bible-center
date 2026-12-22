import type {Board, ItemPlacement} from '@bible-center/core';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';

import {useEffect, useRef, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {addItem, deleteItem, listItems, newItemId, updateItem} from '@/firebase/boardItems';
import {getBoard} from '@/firebase/boards';

const NO_ITEMS: PlacedItem[] = [];

/** How long the board waits after the last arrow key before saving where an item went. */
const KEY_SAVE_DELAY_MS = 600;

export function boardKey(boardId: string) {
  return ['board', boardId] as const;
}

function itemsKey(boardId: string) {
  return ['board', boardId, 'items'] as const;
}

/** Items top to bottom, then left to right, so Tab reaches them in reading order. */
function inReadingOrder(items: PlacedItem[]): PlacedItem[] {
  return [...items].sort((a, b) => a.y - b.y || a.x - b.x);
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
  const items = useQuery({
    queryKey: itemsKey(boardId),
    queryFn: async () => inReadingOrder(await listItems(boardId)),
    enabled: Boolean(board.data),
    refetchOnMount: 'always',
    retry: 4,
  });

  function itemsNow(): PlacedItem[] {
    return queryClient.getQueryData<PlacedItem[]>(itemsKey(boardId)) ?? NO_ITEMS;
  }

  function setItems(change: (items: PlacedItem[]) => PlacedItem[]) {
    queryClient.setQueryData<PlacedItem[]>(itemsKey(boardId), (current) => change(current ?? NO_ITEMS));
  }

  function countItems(by: number) {
    queryClient.setQueryData<Board | null>(boardKey(boardId), (current) =>
      current ? {...current, itemCount: current.itemCount + by} : current,
    );
  }

  const place = useMutation({
    mutationFn: async ({id, placement}: {id: string; placement: ItemPlacement}) => {
      saving.current += 1;

      try {
        await updateItem(boardId, id, {placement});
      } finally {
        saving.current -= 1;
      }
    },
    onError: () => {
      setHasSaveError(true);
      void queryClient.invalidateQueries({queryKey: itemsKey(boardId)});
    },
  });
  const add = useMutation({mutationFn: (item: PlacedItem) => addItem(boardId, item)});
  const edit = useMutation({
    mutationFn: ({id, content, tags}: {id: string; content: ItemContent; tags: string[]}) =>
      updateItem(boardId, id, {content, tags}),
  });
  const remove = useMutation({mutationFn: (id: string) => deleteItem(boardId, id)});

  /** Saves where an item is now, after `delay` ms with no further change to it. */
  function savePlacement(id: string, delay = 0) {
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => {
        timers.current.delete(id);
        const item = itemsNow().find((candidate) => candidate.id === id);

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
          .getQueryData<PlacedItem[]>(itemsKey(boardId))
          ?.find((candidate) => candidate.id === id);

        if (item) {
          void updateItem(boardId, id, {placement: item}).catch(() => undefined);
        }
      }
    };
  }, [boardId, queryClient]);

  return {
    board: board.data,
    isLoading: board.isLoading || (Boolean(board.data) && items.isLoading),
    hasLoadError: board.isError || items.isError,
    reload: () => void (board.isError ? board.refetch() : items.refetch()),
    items: items.data ?? NO_ITEMS,
    /** The last background save failed; the items have been read again. */
    hasSaveError,
    dismissSaveError: () => setHasSaveError(false),
    /**
     * Shows an item somewhere else or at another size, without saving it yet. Given a function, works from the item
     * as it is now, since keys pressed quickly come before the board shows the last one.
     */
    moveLocally: (id: string, placement: Partial<ItemPlacement> | ((item: PlacedItem) => Partial<ItemPlacement>)) => {
      setItems((current) =>
        current.map((item) =>
          item.id === id ? {...item, ...(typeof placement === 'function' ? placement(item) : placement)} : item,
        ),
      );
    },
    savePlacement,
    /** Saves an arrow key's move once the keys stop. */
    savePlacementSoon: (id: string) => savePlacement(id, KEY_SAVE_DELAY_MS),
    /** Adds an item and resolves with it, or rejects if it could not be saved. */
    async add(content: ItemContent, tags: string[], placement: ItemPlacement): Promise<PlacedItem> {
      const item = {id: newItemId(boardId), tags, ...content, ...placement} as PlacedItem;

      await add.mutateAsync(item);
      setItems((current) => [...current, item]);
      countItems(1);

      return item;
    },
    async edit(id: string, content: ItemContent, tags: string[]): Promise<void> {
      await edit.mutateAsync({id, content, tags});
      setItems((current) =>
        current.map((item) => (item.id === id ? ({...item, ...content, tags} as PlacedItem) : item)),
      );
    },
    async remove(id: string): Promise<void> {
      clearTimeout(timers.current.get(id));
      timers.current.delete(id);
      await remove.mutateAsync(id);
      setItems((current) => current.filter((item) => item.id !== id));
      countItems(-1);
    },
  };
}
