import type {FormEvent} from 'react';
import type {CollectionSummary} from '@/firebase/collections';

import {useState} from 'react';
import {COLLECTION_NAME_MAX_LENGTH, isCollectionName, normalizeCollectionName} from '@bible-center/core';
import {ActionIcon, Alert, Button, CheckIcon, Menu, TextInput} from '@mantine/core';
import {bookmarkCount} from '@/components/collections/collectionNames';
import classes from './CollectionPicker.module.scss';

interface CollectionPickerProps {
  collections: readonly CollectionSummary[];
  /** The collection shown, or null when there are none. */
  current: CollectionSummary | null;
  onPick: (id: string) => void;
  onRename: (name: string) => Promise<unknown>;
  /** Resolves once created, after which the page shows the new collection. */
  onCreate: (name: string) => Promise<unknown>;
  onDelete: () => void;
  /** A blocked account can switch between collections but not change them. */
  canChange: boolean;
}

type Mode = 'pick' | 'rename' | 'create';

const ChevronIcon = (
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
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const PlusIcon = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
  </svg>
);

const MoreIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

/**
 * The bookmark collection My verses shows, as a heading that opens the list of collections, with New collection at its
 * end. A menu beside it has Rename and Delete. Renaming and creating edit the name in place of the heading.
 */
export function CollectionPicker({
  collections,
  current,
  onPick,
  onRename,
  onCreate,
  onDelete,
  canChange,
}: CollectionPickerProps) {
  const [mode, setMode] = useState<Mode>('pick');
  const [draft, setDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);
  const name = normalizeCollectionName(draft);
  const isUnchanged = mode === 'rename' && name === current?.name;

  function startEditing(next: Mode) {
    setMode(next);
    setDraft(next === 'rename' ? (current?.name ?? '') : '');
    setHasError(false);
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();

    if (!isCollectionName(name) || isUnchanged) {
      return;
    }

    setIsSaving(true);
    setHasError(false);

    try {
      await (mode === 'rename' ? onRename(name) : onCreate(name));
      setMode('pick');
    } catch {
      setHasError(true);
    } finally {
      setIsSaving(false);
    }
  }

  if (mode !== 'pick') {
    return (
      <>
        <form className={classes.picker} onSubmit={(event) => void saveName(event)}>
          <TextInput
            aria-label={mode === 'rename' ? `New name for ${current?.name}` : 'New collection name'}
            placeholder={mode === 'rename' ? undefined : 'New collection name'}
            className={classes.field}
            size="md"
            maxLength={COLLECTION_NAME_MAX_LENGTH}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            autoFocus
          />
          <Button
            type="submit"
            size="md"
            className={classes.save}
            disabled={!isCollectionName(name) || isUnchanged}
            loading={isSaving}
          >
            {mode === 'rename' ? 'Save' : 'Create'}
          </Button>
          <Button
            variant="subtle"
            size="md"
            className={classes.cancel}
            onClick={() => setMode('pick')}
            disabled={isSaving}
          >
            Cancel
          </Button>
        </form>
        {hasError && (
          <Alert color="red" mb="sm">
            The name could not be saved. Check your connection and try again.
          </Alert>
        )}
      </>
    );
  }

  if (!current) {
    return null;
  }

  return (
    <div className={classes.picker}>
      <h2 className={classes.heading}>
        <Menu position="bottom-start" width={300} checkIcon={<CheckIcon size={12} />}>
          <Menu.Target>
            <button type="button" className={classes.switch} aria-label={`Collection: ${current.name}`}>
              <span className={classes.name}>{current.name}</span>
              {ChevronIcon}
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <div className={classes.list}>
              <Menu.RadioGroup value={current.id} onChange={onPick}>
                {collections.map((collection) => (
                  <Menu.RadioItem
                    key={collection.id}
                    value={collection.id}
                    className={classes.option}
                    classNames={{itemLabel: classes.name}}
                    rightSection={
                      <span className={classes.optionCount}>{collection.bookmarkCount.toLocaleString('en-US')}</span>
                    }
                    closeMenuOnClick
                  >
                    {collection.name}
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </div>
            {canChange && (
              <>
                <Menu.Divider aria-hidden="true" />
                <Menu.Item className={classes.create} leftSection={PlusIcon} onClick={() => startEditing('create')}>
                  New collection
                </Menu.Item>
              </>
            )}
          </Menu.Dropdown>
        </Menu>
      </h2>
      <span className={classes.count}>{bookmarkCount(current.bookmarkCount)}</span>

      {canChange && (
        <Menu position="bottom-start" width={200}>
          <Menu.Target>
            <ActionIcon
              variant="subtle"
              color="gray"
              size={44}
              className={classes.actions}
              aria-label={`Actions for ${current.name}`}
            >
              {MoreIcon}
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item className={classes.option} onClick={() => startEditing('rename')}>
              Rename
            </Menu.Item>
            <Menu.Item className={classes.danger} onClick={onDelete}>
              Delete collection
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      )}
    </div>
  );
}
