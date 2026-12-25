import {beforeEach, describe, expect, it, vi} from 'vite-plus/test';
import {render, screen} from '@testing-library/react';
import {MantineProvider} from '@mantine/core';
import {createMemoryRouter, RouterProvider} from 'react-router';
import {lazyPage} from '@/pages/lazyPage';
import {claimReload} from '@/pages/pageReload';

function open(load: Parameters<typeof lazyPage>[1]) {
  render(
    <MantineProvider>
      <RouterProvider router={createMemoryRouter([lazyPage('/', load)])} />
    </MantineProvider>,
  );
}

describe('lazyPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('shows the page once it loads, and lets a later failure reload the tab', async () => {
    claimReload();
    open(async () => () => <h1>Loaded</h1>);

    expect(await screen.findByRole('heading', {name: 'Loaded'})).toBeTruthy();
    expect(claimReload()).toBe(true);
  });

  it('offers to try again when the page still does not load after a reload', async () => {
    claimReload();
    open(() => Promise.reject(new Error('missing file')));

    expect(await screen.findByRole('button', {name: 'Try again'})).toBeTruthy();
  });

  it('does not reload by itself for a page that loaded but failed while showing', async () => {
    open(async () => () => {
      throw new Error('broken page');
    });

    expect(await screen.findByRole('button', {name: 'Try again'})).toBeTruthy();
  });

  it('allows one reload until a page loads', () => {
    expect(claimReload()).toBe(true);
    expect(claimReload()).toBe(false);
  });
});
