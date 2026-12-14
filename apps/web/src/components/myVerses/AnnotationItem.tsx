import type {Annotation, AnnotationType, VerseReference} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';

import {useState} from 'react';
import {Link} from 'react-router';
import {formatReference, highlightColorOf, spanOf} from '@bible-center/core';
import {Button, Loader} from '@mantine/core';
import {chapterPath} from '@/bible/paths';
import {usePassage} from '@/bible/usePassage';
import {HIGHLIGHT_COLOR_NAMES} from '@/components/highlightColors';
import {HighlightMark} from '@/components/HighlightMark';
import {RemoveDialog} from './RemoveDialog';
import classes from './AnnotationItem.module.scss';

const TYPE_LABELS: Record<AnnotationType, string> = {highlight: 'Highlight', bookmark: 'Bookmark', note: 'Note'};

/** What kind of annotation it is, naming a highlight's color, such as "Green highlight". */
function kindOf(annotation: Annotation): string {
  return annotation.type === 'highlight'
    ? `${HIGHLIGHT_COLOR_NAMES[highlightColorOf(annotation)]} highlight`
    : TYPE_LABELS[annotation.type];
}

interface AnnotationItemProps {
  annotation: Annotation;
  reference: VerseReference;
  translation: TranslationProvider;
  isRemoving: boolean;
  /** Resolves once removed. Called after the person confirms. Left out when it cannot be removed, as for a blocked account. */
  onRemove?: () => Promise<unknown>;
}

/** One highlight, bookmark or note on My verses, with its verses in the selected translation. */
export function AnnotationItem({annotation, reference, translation, isRemoving, onRemove}: AnnotationItemProps) {
  const chapter = {book: reference.book, chapter: reference.startChapter};
  const span = spanOf(annotation);
  const {text, isPending, isError, retry} = usePassage(reference, translation);
  const title = formatReference(reference);
  const label = TYPE_LABELS[annotation.type].toLowerCase();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <article className={classes.item}>
      <div className={classes.head}>
        <Link className={classes.reference} to={`${chapterPath(chapter)}#v${span.start}`}>
          {title}
        </Link>
        <span className={classes.kind}>{kindOf(annotation)}</span>
      </div>

      {isPending && <Loader size="sm" mt={8} aria-label={`Loading ${title}`} />}

      {isError && (
        <p className={classes.missing}>
          {'The text could not be loaded. '}
          <Button variant="subtle" size="compact-sm" onClick={retry}>
            Try again
          </Button>
        </p>
      )}

      {!isPending &&
        !isError &&
        (text ? (
          <p className={classes.text}>
            {annotation.type === 'highlight' ? (
              <HighlightMark color={highlightColorOf(annotation)}>{text}</HighlightMark>
            ) : (
              text
            )}
          </p>
        ) : (
          <p className={classes.missing}>{`The ${translation.name} has no verses at this reference.`}</p>
        ))}

      {annotation.text && <p className={classes.note}>{annotation.text}</p>}

      {onRemove && (
        <button
          type="button"
          className={classes.remove}
          aria-label={`Remove ${label} on ${title}`}
          onClick={() => setIsConfirming(true)}
        >
          {`Remove ${label}`}
        </button>
      )}

      {isConfirming && onRemove && (
        <RemoveDialog
          label={label}
          title={title}
          isRemoving={isRemoving}
          onConfirm={onRemove}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </article>
  );
}
