import type {FormEvent} from 'react';
import type {CollectionSummary} from '@/firebase/collections';

import {useId, useState} from 'react';
import {COLLECTION_NAME_MAX_LENGTH, isCollectionName, normalizeCollectionName} from '@bible-center/core';
import {ActionIcon, Alert, Button, Menu, NativeSelect, TextInput} from '@mantine/core';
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
  /** Phones put New, Rename and Delete in a menu. */
  isCompact: boolean;
  /** A blocked account can switch between collections but not change them. */
  canChange: boolean;
}

type Mode = 'pick' | 'rename' | 'create';

const TrashIcon = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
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
 * My verses' bookmark collection picker, with each collection's count, and Rename, Delete and New collection. Renaming
 * and creating edit the name in place of the picker.
 */
export function CollectionPicker({
  collections,
  current,
  onPick,
  onRename,
  onCreate,
  onDelete,
  isCompact,
  canChange,
}: CollectionPickerProps) {
  const selectId = useId();
  const fieldId = useId();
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
          <label htmlFor={fieldId} className={classes.label}>
            {mode === 'rename' ? 'Rename' : 'New collection'}
          </label>
          <TextInput
            id={fieldId}
            className={classes.field}
            size="md"
            maxLength={COLLECTION_NAME_MAX_LENGTH}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            autoFocus
          />
          <Button type="submit" size="md" disabled={!isCollectionName(name) || isUnchanged} loading={isSaving}>
            {mode === 'rename' ? 'Save name' : 'Create'}
          </Button>
          <Button variant="default" size="md" onClick={() => setMode('pick')} disabled={isSaving}>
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
      <label htmlFor={selectId} className={isCompact ? classes.hiddenLabel : classes.label}>
        Collection
      </label>
      <NativeSelect
        id={selectId}
        className={classes.select}
        size="md"
        value={current.id}
        data={collections.map(({id, name: collectionName, bookmarkCount}) => ({
          value: id,
          label: `${collectionName} (${bookmarkCount.toLocaleString('en-US')})`,
        }))}
        onChange={(event) => onPick(event.currentTarget.value)}
      />

      {canChange &&
        (isCompact ? (
          <Menu position="bottom-end" width={210}>
            <Menu.Target>
              <ActionIcon variant="default" size={44} aria-label="Collection actions">
                {MoreIcon}
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={() => startEditing('create')}>New collection</Menu.Item>
              <Menu.Item onClick={() => startEditing('rename')}>{`Rename ${current.name}`}</Menu.Item>
              <Menu.Divider aria-hidden="true" />
              <Menu.Item className={classes.danger} onClick={onDelete}>{`Delete ${current.name}`}</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        ) : (
          <>
            <Button variant="subtle" size="md" className={classes.quiet} onClick={() => startEditing('rename')}>
              Rename
            </Button>
            <ActionIcon
              variant="subtle"
              color="gray"
              className={classes.trash}
              size={44}
              aria-label={`Delete ${current.name}`}
              title={`Delete ${current.name}`}
              onClick={onDelete}
            >
              {TrashIcon}
            </ActionIcon>
            <span className={classes.spacer} />
            <Button variant="default" size="md" leftSection={PlusIcon} onClick={() => startEditing('create')}>
              New collection
            </Button>
          </>
        ))}
    </div>
  );
}
