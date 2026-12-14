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

/**
 * What kind of annotation it is, naming a highlight's color, such as "Green highlight", and a bookmark's collection
 * when it has one to show, such as "Bookmark in Comfort".
 */
function kindOf(annotation: Annotation, collectionName: string | undefined): string {
  if (annotation.type === 'highlight') {
    return `${HIGHLIGHT_COLOR_NAMES[highlightColorOf(annotation)]} highlight`;
  }

  return collectionName ? `${TYPE_LABELS[annotation.type]} in ${collectionName}` : TYPE_LABELS[annotation.type];
}

/** The remove button's words, and what the confirmation says it removes. */
function removalOf(annotation: Annotation, title: string, collection: string | undefined) {
  if (annotation.type === 'bookmark' && collection) {
    return {
      action: `Remove from ${collection}`,
      label: `Remove from ${collection}, ${title}`,
      description: `This removes ${title} from ${collection}.`,
    };
  }

  const label = TYPE_LABELS[annotation.type].toLowerCase();

  return {
    action: `Remove ${label}`,
    label: `Remove ${label} on ${title}`,
    description: `This removes the ${label} on ${title}.`,
  };
}

interface AnnotationItemProps {
  annotation: Annotation;
  reference: VerseReference;
  translation: TranslationProvider;
  /** A bookmark's collection, which its remove button names. */
  collectionName?: string;
  /** Whether the kind names the collection, as in the All view, where a verse in two collections is listed twice. */
  showsCollection: boolean;
  isRemoving: boolean;
  /** Resolves once removed. Called after the person confirms. Left out when it cannot be removed, as for a blocked account. */
  onRemove?: () => Promise<unknown>;
}

/** One highlight, bookmark or note on My verses, with its verses in the selected translation. */
export function AnnotationItem({
  annotation,
  reference,
  translation,
  collectionName,
  showsCollection,
  isRemoving,
  onRemove,
}: AnnotationItemProps) {
  const chapter = {book: reference.book, chapter: reference.startChapter};
  const span = spanOf(annotation);
  const {text, isPending, isError, retry} = usePassage(reference, translation);
  const title = formatReference(reference);
  const removal = removalOf(annotation, title, collectionName);
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <article className={classes.item}>
      <div className={classes.head}>
        <Link className={classes.reference} to={`${chapterPath(chapter)}#v${span.start}`}>
          {title}
        </Link>
        <span className={classes.kind}>{kindOf(annotation, showsCollection ? collectionName : undefined)}</span>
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
          aria-label={removal.label}
          onClick={() => setIsConfirming(true)}
        >
          {removal.action}
        </button>
      )}

      {isConfirming && onRemove && (
        <RemoveDialog
          action={removal.action}
          description={removal.description}
          isRemoving={isRemoving}
          onConfirm={onRemove}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </article>
  );
}
