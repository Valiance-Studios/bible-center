import type {HighlightColor} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';

import {useState} from 'react';
import {BOARD_TEXT_LIMITS, HIGHLIGHT_COLORS} from '@bible-center/core';

import {Alert, Button, CheckIcon, ColorSwatch, Group, Modal, Textarea, TextInput, UnstyledButton} from '@mantine/core';

import {useReferenceSpan} from '@/bible/useReferenceSpan';
import {HIGHLIGHT_COLOR_NAMES, highlightCssColor} from '@/components/highlightColors';
import {SupportContact} from '@/components/SupportContact';
import {wasRefusedForBlock} from '@/stores/auth';
import {verseItemReference} from './itemWords';
import {TagField} from './TagField';
import {tintClass} from './tints';
import {VersePassage} from './VersePassage';
import classes from './Board.module.scss';

type ItemKind = ItemContent['kind'];

interface ItemEditorProps {
  kind: ItemKind;
  /** The item being edited; leave out to add one. */
  item?: PlacedItem;
  boardTags: readonly string[];
  translation: TranslationProvider;
  /** Resolves once saved, which closes the form, or rejects to say it could not be. */
  onSave: (content: ItemContent, tags: string[]) => Promise<unknown>;
  onClose: () => void;
}

const ADD_HEADINGS: Record<ItemKind, string> = {text: 'Add text', verse: 'Add a verse'};
const EDIT_HEADINGS: Record<ItemKind, string> = {text: 'Edit text', verse: 'Edit verse'};

/** The digits of a verse id that name its book and chapter. */
function chapterOf(verseId: string): string {
  return verseId.slice(0, 5);
}

function ColorChoice({color, onChoose}: {color: HighlightColor; onChoose: (color: HighlightColor) => void}) {
  return (
    <div className={classes.field}>
      <span className={classes.label} id="item-color">
        Color
      </span>
      <div className={classes.swatches} role="radiogroup" aria-labelledby="item-color">
        {HIGHLIGHT_COLORS.map((option) => (
          <UnstyledButton
            key={option}
            className={classes.swatch}
            role="radio"
            aria-checked={option === color}
            aria-label={HIGHLIGHT_COLOR_NAMES[option]}
            onClick={() => onChoose(option)}
          >
            <ColorSwatch component="span" color={highlightCssColor(option)} size={30} className={classes.swatchDot}>
              {option === color && <CheckIcon size={12} />}
            </ColorSwatch>
          </UnstyledButton>
        ))}
      </div>
    </div>
  );
}

/** The form that adds an item to the board, or edits one and its tags. */
export function ItemEditor({kind, item, boardTags, translation, onSave, onClose}: ItemEditorProps) {
  const [text, setText] = useState(item?.kind === 'text' ? item.text : '');
  const [color, setColor] = useState<HighlightColor>(item?.kind === 'text' ? item.color : 'yellow');
  const [referenceText, setReferenceText] = useState(item?.kind === 'verse' ? verseItemReference(item) : '');
  const [tags, setTags] = useState(item?.tags ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<'error' | 'blocked' | null>(null);
  const {span, title, passage, problem: referenceProblem} = useReferenceSpan(referenceText, translation);
  const isOneChapter = span !== null && chapterOf(span.startVerse) === chapterOf(span.endVerse);
  const verseProblem =
    span && !isOneChapter
      ? 'A verse item holds verses from one chapter. Add another verse item for the next chapter.'
      : referenceProblem;
  const content: ItemContent | null =
    kind === 'text'
      ? text.trim()
        ? {kind, text: text.trim(), color}
        : null
      : span && isOneChapter
        ? {kind, startVerse: span.startVerse, endVerse: span.endVerse}
        : null;

  async function save() {
    if (!content) {
      return;
    }

    setFailure(null);
    setIsSaving(true);

    try {
      await onSave(content, tags);
      onClose();
    } catch (error) {
      setFailure((await wasRefusedForBlock(error)) ? 'blocked' : 'error');
      setIsSaving(false);
    }
  }

  return (
    <Modal
      opened
      size={560}
      onClose={onClose}
      title={item ? EDIT_HEADINGS[kind] : ADD_HEADINGS[kind]}
      closeButtonProps={{'aria-label': 'Close without saving'}}
    >
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {kind === 'text' && (
          <>
            <Textarea
              label="Text"
              description="Plain text, up to 2,000 characters."
              inputWrapperOrder={['label', 'input', 'description']}
              size="md"
              autosize
              minRows={5}
              maxRows={12}
              maxLength={BOARD_TEXT_LIMITS.text}
              classNames={{input: tintClass(color)}}
              value={text}
              onChange={(event) => setText(event.currentTarget.value)}
              data-autofocus
            />
            <ColorChoice color={color} onChoose={setColor} />
          </>
        )}

        {kind === 'verse' && (
          <>
            <TextInput
              label="Reference"
              placeholder="Psalm 23:1–3"
              size="md"
              value={referenceText}
              description={verseProblem ? undefined : 'One verse, or several from the same chapter.'}
              error={verseProblem ?? undefined}
              inputWrapperOrder={['label', 'input', 'description', 'error']}
              onChange={(event) => setReferenceText(event.currentTarget.value)}
              data-autofocus
            />
            {span && isOneChapter && (
              <div className={classes.field}>
                <div className={classes.versePreview}>
                  <VersePassage
                    reference={<span className={classes.verseReference}>{title}</span>}
                    translation={translation.abbreviation}
                    sections={passage.sections}
                    isPending={passage.isPending}
                    isError={passage.isError}
                  />
                </div>
                <p className={classes.help}>Verses show in the translation chosen at the top of the board.</p>
              </div>
            )}
            {passage.isError && (
              <p className={classes.problem}>The verse could not be loaded. Check your connection and try again.</p>
            )}
          </>
        )}

        <TagField tags={tags} onChange={setTags} suggestions={boardTags} />

        {failure === 'blocked' && (
          <Alert color="red" role="alert">
            Your account has been blocked, so this could not be saved.
            <SupportContact />
          </Alert>
        )}
        {failure === 'error' && (
          <Alert color="red" role="alert">
            It could not be saved. Check your connection and try again.
          </Alert>
        )}

        <Group justify="flex-end" className={classes.formActions}>
          <Button variant="default" size="md" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={!content || failure === 'blocked'} loading={isSaving}>
            {item ? 'Save' : 'Add to board'}
          </Button>
        </Group>
      </form>
    </Modal>
  );
}
