import type {ReactNode} from 'react';
import type {PassageSection} from '@/bible/usePassage';

import classes from './Board.module.scss';

interface VersePassageProps {
  /** The reference, as text or as a link to the reader. */
  reference: ReactNode;
  /** The translation's initialism, such as BSB. */
  translation: string;
  sections: PassageSection[];
  isPending: boolean;
  isError: boolean;
}

/** A verse or verses with their reference above, as a verse item and its form's preview show them. */
export function VersePassage({reference, translation, sections, isPending, isError}: VersePassageProps) {
  return (
    <>
      <div className={classes.verseHead}>
        {reference}
        <span className={classes.verseTranslation}>{translation}</span>
      </div>
      {isError && <p className={classes.verseProblem}>The verse could not be loaded.</p>}
      {!isError && !isPending && (
        <p className={classes.scripture}>
          {sections.flatMap(({chapter, verses}) =>
            verses.map(({verse, text}) => (
              <span key={`${chapter}:${verse}`}>
                <sup>{verse}</sup>
                {text}{' '}
              </span>
            )),
          )}
        </p>
      )}
    </>
  );
}
