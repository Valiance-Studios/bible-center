import type {ComponentType} from 'react';
import type {RouteObject} from 'react-router';

import {PageError} from './PageError';
import {PageLoading} from './PageLoading';
import {clearReload, PageLoadError} from './pageReload';

/** A route whose page is in its own file, loaded when someone first opens it. */
export function lazyPage(path: string, load: () => Promise<ComponentType>): RouteObject {
  return {
    path,
    lazy: async () => {
      try {
        const Component = await load();

        clearReload();

        return {Component};
      } catch (error) {
        throw new PageLoadError(`Could not load the page at ${path}.`, {cause: error});
      }
    },
    hydrateFallbackElement: <PageLoading />,
    errorElement: <PageError />,
  };
}
