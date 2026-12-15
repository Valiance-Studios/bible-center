import {Navigate} from 'react-router';
import {lastReading} from '@/bible/lastReading';
import {chapterPath, READER_START_PATH} from '@/bible/paths';

/** Opens the reader where the visitor left off, or at its start for a new one. */
export function ContinueReading() {
  const chapter = lastReading();

  return <Navigate to={chapter ? chapterPath(chapter) : READER_START_PATH} replace />;
}
