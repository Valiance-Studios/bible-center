import type {CarouselContent} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {PlacedItem, SlotItem} from '@/firebase/boardItems';
import type {ChildKind} from './ContentForm';
import type {SaveFailureKind} from './SaveFailure';
import type {ChildDraft} from './useBoard';

import {useState} from 'react';
import {BOARD_LIMITS, BOARD_TEXT_LIMITS} from '@bible-center/core';
import {ActionIcon, Button, Group, SimpleGrid, TextInput} from '@mantine/core';
import {ContentForm} from './ContentForm';
import {EditorModal} from './EditorModal';
import {editorHeading, photoRoomLeft} from './ItemEditor';
import {ITEM_KIND_NAMES, itemSummary} from './itemWords';
import {ItemsFullText, SaveFailure, saveFailureOf} from './SaveFailure';
import classes from './Board.module.scss';

interface CarouselEditorProps {
  boardId: string;
  /** The carousel being edited, and its items; leave out to add one. */
  carousel?: PlacedItem & CarouselContent;
  savedChildren: readonly SlotItem[];
  /** How many items the board holds now. */
  itemCount: number;
  boardTags: readonly string[];
  translation: TranslationProvider;
  /** The size of the owner's photos, once read. */
  photoBytes: number | undefined;
  newItemId: () => string;
  /** Resolves once saved, which closes the form, or rejects to say it could not be. */
  onSave: (title: string, children: ChildDraft[]) => Promise<unknown>;
  onClose: () => void;
}

/** The form open in place of the carousel's: one of its items, new or being edited. */
interface ChildForm {
  kind: ChildKind;
  /** Its place in the list; leave out for one being added. */
  index?: number;
}

const CHILD_KINDS: ChildKind[] = ['photo', 'video', 'text', 'verse'];

function Icon({path}: {path: string}) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function draftOf(slot: SlotItem): ChildDraft {
  const {id, tags, carouselId: _carouselId, position: _position, ...content} = slot;

  return {id, tags, content};
}

function draftBytes(draft: ChildDraft): number {
  return draft.content.kind === 'photo' ? draft.content.bytes : 0;
}

interface MiniButtonProps {
  label: string;
  path: string;
  isDanger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/** One of the small buttons beside each item in the list. */
function MiniButton({label, path, isDanger, ...props}: MiniButtonProps) {
  return (
    <ActionIcon
      variant="subtle"
      color={isDanger ? 'red' : 'gray'}
      size={44}
      className={classes.childButton}
      aria-label={label}
      {...props}
    >
      <Icon path={path} />
    </ActionIcon>
  );
}

/**
 * The form that adds a carousel or edits one: its title, its items in order, and a form for each item in its place.
 * Nothing is saved until the carousel is.
 */
export function CarouselEditor({
  boardId,
  carousel,
  savedChildren,
  itemCount,
  boardTags,
  translation,
  photoBytes,
  newItemId,
  onSave,
  onClose,
}: CarouselEditorProps) {
  const [title, setTitle] = useState(carousel?.title ?? '');
  const [children, setChildren] = useState<ChildDraft[]>(() => savedChildren.map(draftOf));
  const [childForm, setChildForm] = useState<ChildForm | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailureKind | null>(null);
  const savedIds = new Set(savedChildren.map(({id}) => id));
  const adding = children.filter(({id}) => !savedIds.has(id)).length + (carousel ? 0 : 1);
  const removing = savedChildren.filter(({id}) => !children.some((child) => child.id === id)).length;
  const isFull = itemCount + adding - removing >= BOARD_LIMITS.items;
  const trimmedTitle = title.trim();
  const carouselName = trimmedTitle || 'the carousel';
  const isValid = trimmedTitle.length > 0 && children.length > 0;

  /** How large one item's photo may be: the room left, less what the other new photos here take. */
  function photoRoomFor(index: number | undefined): number | undefined {
    if (photoBytes === undefined) {
      return undefined;
    }

    const saved = new Map(savedChildren.map((slot) => [slot.id, slot.kind === 'photo' ? slot.bytes : 0]));
    const pending = children.reduce(
      (sum, child, position) => (position === index ? sum : sum + draftBytes(child) - (saved.get(child.id) ?? 0)),
      0,
    );
    const own = index === undefined ? 0 : (saved.get(children[index]?.id ?? '') ?? 0);
    const freed = savedChildren
      .filter(({id}) => !children.some((child) => child.id === id))
      .reduce((sum, slot) => sum + (slot.kind === 'photo' ? slot.bytes : 0), 0);

    return photoRoomLeft(photoBytes) - pending + own + freed;
  }

  function move(index: number, by: number) {
    setChildren((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);

      if (moved) {
        next.splice(index + by, 0, moved);
      }

      return next;
    });
  }

  async function save() {
    setFailure(null);
    setIsSaving(true);

    try {
      await onSave(trimmedTitle, children);
      onClose();
    } catch (error) {
      setFailure(await saveFailureOf(error));
      setIsSaving(false);
    }
  }

  if (childForm) {
    const editing = childForm.index === undefined ? undefined : children[childForm.index];
    const back = () => setChildForm(null);

    return (
      <EditorModal title={editorHeading(childForm.kind, !editing, carouselName)} onClose={onClose} onBack={back}>
        <ContentForm
          boardId={boardId}
          kind={childForm.kind}
          start={
            editing && {
              id: editing.id,
              content: editing.content,
              tags: editing.tags,
              photo: editing.photo,
              isSaved: savedIds.has(editing.id),
            }
          }
          boardTags={boardTags}
          translation={translation}
          photoRoom={photoRoomFor(childForm.index)}
          submitLabel={editing ? 'Save' : 'Add to carousel'}
          cancelLabel="Back"
          onCancel={back}
          onSubmit={(content, tags, photo) => {
            const draft: ChildDraft = {id: editing?.id ?? newItemId(), content, tags, ...(photo ? {photo} : {})};

            setChildren((current) =>
              childForm.index === undefined
                ? [...current, draft]
                : current.map((child, index) => (index === childForm.index ? draft : child)),
            );
            back();
          }}
        />
      </EditorModal>
    );
  }

  return (
    <EditorModal title={carousel ? 'Edit carousel' : 'Add a carousel'} onClose={onClose}>
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();

          if (isValid) {
            void save();
          }
        }}
      >
        <TextInput
          label="Title"
          size="md"
          maxLength={BOARD_TEXT_LIMITS.carouselTitle}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          data-autofocus
        />

        <div className={classes.field}>
          <span className={classes.label} id="carousel-items">
            Items
          </span>
          <p className={classes.help}>
            Shown one at a time. The arrows wrap around, so after the last item comes the first. Each item has its own
            tags.
          </p>
          {children.length > 0 ? (
            <ol className={classes.childList} aria-labelledby="carousel-items">
              {children.map((child, index) => {
                const summary = itemSummary(child.content);

                return (
                  <li key={child.id} className={classes.child}>
                    <span className={classes.childText}>
                      <span className={classes.childKind}>
                        {index + 1}. {ITEM_KIND_NAMES[child.content.kind]}
                      </span>
                      <span className={classes.childMain}>{summary}</span>
                      <span className={classes.childTags}>
                        {child.tags.length > 0 ? `Tags: ${child.tags.join(', ')}` : 'No tags'}
                      </span>
                    </span>
                    <MiniButton
                      label={`Move ${summary} up`}
                      path="M6 15l6-6 6 6"
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    />
                    <MiniButton
                      label={`Move ${summary} down`}
                      path="M6 9l6 6 6-6"
                      disabled={index === children.length - 1}
                      onClick={() => move(index, 1)}
                    />
                    <MiniButton
                      label={`Edit ${summary}`}
                      path="M4 20h4L19 9l-4-4L4 16z"
                      onClick={() => setChildForm({kind: child.content.kind, index})}
                    />
                    <MiniButton
                      label={`Remove ${summary} from the carousel`}
                      path="M6 6l12 12M18 6L6 18"
                      isDanger
                      onClick={() => setChildren((current) => current.filter((_, at) => at !== index))}
                    />
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={classes.emptyList}>Nothing in this carousel yet. Add at least one item.</p>
          )}
        </div>

        <div className={classes.field} role="group" aria-labelledby="carousel-add">
          <span className={classes.label} id="carousel-add">
            Add to the carousel
          </span>
          <SimpleGrid cols={{base: 2, xs: 4}} spacing={8}>
            {CHILD_KINDS.map((kind) => (
              <Button key={kind} variant="default" size="md" disabled={isFull} onClick={() => setChildForm({kind})}>
                {ITEM_KIND_NAMES[kind]}
              </Button>
            ))}
          </SimpleGrid>
          {isFull && (
            <p className={classes.limit} role="status">
              <ItemsFullText />
            </p>
          )}
        </div>

        {failure && <SaveFailure kind={failure} />}

        <Group justify="flex-end" className={classes.formActions}>
          <Button variant="default" size="md" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={!isValid || failure === 'blocked'} loading={isSaving}>
            {carousel ? 'Save' : 'Add to board'}
          </Button>
        </Group>
      </form>
    </EditorModal>
  );
}
