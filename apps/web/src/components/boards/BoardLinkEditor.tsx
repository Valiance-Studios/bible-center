import type {BoardLinkContent} from '@bible-center/core';
import type {PlacedItem} from '@/firebase/boardItems';
import type {LinkedBoards} from './useLinkedBoards';

import {useState} from 'react';
import {Link} from 'react-router';
import {Alert, Button, Group, Loader, Radio, TextInput} from '@mantine/core';
import {BOARDS_PATH} from './boardPaths';
import {BoardPreview} from './BoardPreview';
import {editedOn, itemCount} from './boardWords';
import {EditorModal} from './EditorModal';
import {SaveFailure} from './SaveFailure';
import {TagField} from './TagField';
import {useFormSave} from './useFormSave';
import classes from './Board.module.scss';

interface BoardLinkEditorProps {
  /** The board the link goes on, which is not offered. */
  boardId: string;
  /** The link being edited; leave out to add one. */
  item?: PlacedItem & BoardLinkContent;
  linkedBoards: LinkedBoards;
  boardTags: readonly string[];
  /** Resolves once saved, which closes the form, or rejects to say it could not be. */
  onSave: (content: BoardLinkContent, tags: string[]) => Promise<unknown>;
  onClose: () => void;
}

const FindIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

/** The form that adds a link to another of the owner's boards, or points one elsewhere and tags it. */
export function BoardLinkEditor({boardId, item, linkedBoards, boardTags, onSave, onClose}: BoardLinkEditorProps) {
  const [chosenId, setChosenId] = useState(item?.linkedBoardId ?? '');
  const [filter, setFilter] = useState('');
  const [tags, setTags] = useState(item?.tags ?? []);
  const {isSaving, failure, save} = useFormSave();
  const [now] = useState(() => new Date());
  const others = linkedBoards.boards.filter(({id}) => id !== boardId);
  const term = filter.trim().toLowerCase();
  const shown = others.filter(({title}) => title.toLowerCase().includes(term));
  const isChosen = others.some(({id}) => id === chosenId);

  return (
    <EditorModal title={item ? 'Edit board link' : 'Add a board link'} onClose={onClose}>
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();

          if (isChosen) {
            void save(async () => {
              await onSave({kind: 'boardLink', linkedBoardId: chosenId}, tags);
              onClose();
            });
          }
        }}
      >
        <fieldset className={classes.linkField}>
          <legend className={classes.label}>Board</legend>
          {linkedBoards.isLoading ? (
            <Loader size="sm" aria-label="Loading your boards" />
          ) : linkedBoards.isError ? (
            <Alert color="red" title="Your boards could not be loaded">
              <p className={classes.alertText}>Check your connection and try again.</p>
              <Button onClick={linkedBoards.reload}>Try again</Button>
            </Alert>
          ) : others.length === 0 ? (
            <p className={classes.emptyList}>
              You have no other boards yet.{' '}
              <Link className={classes.limitLink} to={BOARDS_PATH}>
                Start one on the Boards page
              </Link>
              , then link to it from here.
            </p>
          ) : (
            <>
              <p className={classes.help}>
                Choose one of your other boards. The card shows its title and a small picture of it, and opens it.
              </p>
              <TextInput
                type="search"
                size="md"
                aria-label="Find a board"
                placeholder="Find a board"
                leftSection={FindIcon}
                value={filter}
                onChange={(event) => setFilter(event.currentTarget.value)}
                data-autofocus
              />
              <Radio.Group value={chosenId} onChange={setChosenId} aria-label="Boards">
                <div className={classes.linkList}>
                  {shown.map((board) => (
                    <Radio.Card key={board.id} value={board.id} className={classes.linkChoice}>
                      <Radio.Indicator />
                      <BoardPreview boardId={board.id} itemCount={board.itemCount} className={classes.linkMini} />
                      <span className={classes.linkText}>
                        <span className={classes.linkChoiceTitle}>{board.title}</span>
                        <span className={classes.linkMeta}>
                          {itemCount(board.itemCount)} · edited {editedOn(board.updatedAt, now)}
                        </span>
                      </span>
                    </Radio.Card>
                  ))}
                  {shown.length === 0 && (
                    <p className={classes.noMatch}>None of your other boards matches “{filter.trim()}”.</p>
                  )}
                </div>
              </Radio.Group>
            </>
          )}
        </fieldset>

        <TagField
          tags={tags}
          onChange={setTags}
          suggestions={boardTags}
          searchHelp="Search on the board finds a board link by its tags and the linked board’s title."
        />

        {failure && <SaveFailure kind={failure} />}

        <Group justify="flex-end" className={classes.formActions}>
          <Button variant="default" size="md" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={!isChosen || failure === 'blocked'} loading={isSaving}>
            {item ? 'Save' : 'Add to board'}
          </Button>
        </Group>
      </form>
    </EditorModal>
  );
}
