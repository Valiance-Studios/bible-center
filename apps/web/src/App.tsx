import {useEffect} from 'react';
import {MutationCache, QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {createBrowserRouter, Navigate, RouterProvider} from 'react-router';
import {MantineProvider} from '@mantine/core';
import {MEMORIZE_PRACTICE_PATH} from '@/bible/paths';
import {AppLayout} from '@/components/AppLayout';
import {BOARD_PATH, BOARDS_PATH, SAMPLE_BOARD_PATH} from '@/components/boards/boardPaths';
import {ContinueReading} from '@/components/reader/ContinueReading';
import {HomePage} from '@/pages/HomePage';
import {lazyPage} from '@/pages/lazyPage';
import {useAuthStore, wasRefusedForBlock} from '@/stores/auth';
import {useTranslationSync} from '@/stores/useTranslationSync';
import {mantineCssVariables, mantineTheme} from '@/theme/mantineTheme';

// The home page comes with the app, and every other page loads when first opened.
const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      {path: '/', element: <HomePage />},
      {path: '/read', element: <ContinueReading />},
      lazyPage('/read/:book/:chapter', async () => (await import('@/pages/ReaderPage')).ReaderPage),
      lazyPage('/search', async () => (await import('@/pages/SearchPage')).SearchPage),
      lazyPage('/topics', async () => (await import('@/pages/TopicsPage')).TopicsPage),
      lazyPage('/topics/:slug', async () => (await import('@/pages/TopicPage')).TopicPage),
      lazyPage('/memorize', async () => (await import('@/pages/MemorizePage')).MemorizePage),
      lazyPage(MEMORIZE_PRACTICE_PATH, async () => (await import('@/pages/MemorizePracticePage')).MemorizePracticePage),
      lazyPage('/my-verses', async () => (await import('@/pages/MyVersesPage')).MyVersesPage),
      lazyPage(BOARDS_PATH, async () => (await import('@/pages/BoardsPage')).BoardsPage),
      lazyPage('/review', async () => (await import('@/pages/ReviewPage')).ReviewPage),
      lazyPage('/people', async () => (await import('@/pages/PeoplePage')).PeoplePage),
      lazyPage('/privacy', async () => (await import('@/pages/PrivacyPage')).PrivacyPage),
    ],
  },
  // A board fills the window under its own bar, in place of the app's.
  lazyPage(BOARD_PATH, async () => (await import('@/pages/BoardPage')).BoardPage),
  lazyPage(SAMPLE_BOARD_PATH, async () => (await import('@/pages/SampleBoardPage')).SampleBoardPage),
  lazyPage('/sign-in', async () => (await import('@/pages/SignInPage')).SignInPage),
  {path: '*', element: <Navigate to="/" replace />},
]);

// Published Bible text does not change while someone is reading it.
const queryClient = new QueryClient({
  defaultOptions: {queries: {staleTime: Infinity, retry: 1}},
  // A save refused because an admin blocked the account during this visit switches the pages to the blocked notice.
  mutationCache: new MutationCache({onError: (error) => void wasRefusedForBlock(error)}),
});

export function App() {
  const init = useAuthStore((state) => state.init);

  useEffect(() => init(), [init]);
  useTranslationSync();

  return (
    <MantineProvider theme={mantineTheme} cssVariablesResolver={mantineCssVariables} defaultColorScheme="auto">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>
  );
}
