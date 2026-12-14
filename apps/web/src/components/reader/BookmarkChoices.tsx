import type {FormEvent} from 'react';
import type {CollectionSummary} from '@/firebase/collections';

import {useState} from 'react';
import {COLLECTION_NAME_MAX_LENGTH, isCollectionName, normalizeCollectionName} from '@bible-center/core';
import {Button, Checkbox, TextInput, UnstyledButton} from '@mantine/core';
import classes from './BookmarkChoices.module.scss';

/** What the person chose: the existing collections checked, and the names of new ones checked. */
export interface BookmarkChoice {
  checked: string[];
  newNames: string[];
}

interface BookmarkChoicesProps {
  /** A heading, such as "Save Psalm 23:3 to", with the id that names the popover. Left out in a sheet, which has its own. */
  heading?: {id: string; text: string};
  collections: readonly CollectionSummary[];
  /** The collections already holding the selection, checked to begin with. */
  initiallyChecked: readonly string[];
  isSaving: boolean;
  onSave: (choice: BookmarkChoice) => void;
  onCancel: () => void;
  /** Phones show the buttons side by side, filling the sheet. */
  isSheet?: boolean;
}

/** A collection named here, saved only with the bookmark. */
interface NewCollection {
  key: string;
  name: string;
  isChecked: boolean;
}

const PlusIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" />
  </svg>
);

/**
 * The bookmark popover's contents, also shown in a sheet on phones: every collection with its count, checked where the
 * selection is already saved. Save applies the changes. With nothing checked on a bookmarked selection, it removes it.
 */
export function BookmarkChoices({
  heading,
  collections,
  initiallyChecked,
  isSaving,
  onSave,
  onCancel,
  isSheet = false,
}: BookmarkChoicesProps) {
  const [checked, setChecked] = useState<string[]>([...initiallyChecked]);
  const [added, setAdded] = useState<NewCollection[]>([]);
  const [isNaming, setIsNaming] = useState(false);
  const [draft, setDraft] = useState('');
  const name = normalizeCollectionName(draft);
  const wasSaved = initiallyChecked.length > 0;
  const newNames = added.filter((each) => each.isChecked).map((each) => each.name);
  const isRemoving = wasSaved && checked.length === 0 && newNames.length === 0;
  const canSave = wasSaved || checked.length > 0 || newNames.length > 0;

  function toggle(id: string) {
    setChecked((current) => (current.includes(id) ? current.filter((each) => each !== id) : [...current, id]));
  }

  function addCollection(event: FormEvent) {
    event.preventDefault();

    if (!isCollectionName(name)) {
      return;
    }

    setAdded((current) => [...current, {key: `new-${current.length}`, name, isChecked: true}]);
    setDraft('');
    setIsNaming(false);
  }

  return (
    <div className={classes.choices}>
      {heading && (
        <h2 id={heading.id} className={classes.title}>
          {heading.text}
        </h2>
      )}

      <div className={classes.list}>
        {collections.map((collection) => (
          <Checkbox
            key={collection.id}
            classNames={{root: classes.choice, body: classes.choiceBody, labelWrapper: classes.choiceLabel}}
            checked={checked.includes(collection.id)}
            onChange={() => toggle(collection.id)}
            label={
              <>
                <span className={classes.name}>{collection.name}</span>
                <span className={classes.count}>{collection.bookmarkCount.toLocaleString('en-US')}</span>
              </>
            }
          />
        ))}
        {added.map((collection) => (
          <Checkbox
            key={collection.key}
            classNames={{root: classes.choice, body: classes.choiceBody, labelWrapper: classes.choiceLabel}}
            checked={collection.isChecked}
            onChange={() =>
              setAdded((current) =>
                current.map((each) => (each.key === collection.key ? {...each, isChecked: !each.isChecked} : each)),
              )
            }
            label={
              <>
                <span className={classes.name}>{collection.name}</span>
                <span className={classes.count}>0</span>
              </>
            }
          />
        ))}
      </div>

      {isNaming ? (
        <form className={classes.newForm} onSubmit={addCollection}>
          <TextInput
            className={classes.newField}
            aria-label="New collection name"
            placeholder="New collection name"
            maxLength={COLLECTION_NAME_MAX_LENGTH}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            autoFocus
          />
          <Button type="submit" variant="default" disabled={!isCollectionName(name)}>
            Add
          </Button>
        </form>
      ) : (
        <UnstyledButton className={classes.newButton} onClick={() => setIsNaming(true)}>
          {PlusIcon}
          New collection
        </UnstyledButton>
      )}

      <div className={isSheet ? classes.sheetActions : classes.actions}>
        <Button variant="default" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button
          color={isRemoving ? 'red' : undefined}
          disabled={!canSave}
          loading={isSaving}
          onClick={() => onSave({checked, newNames})}
        >
          {isRemoving ? 'Remove bookmark' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
