import {useState} from 'react';
import {BOARD_LIMITS, BOARD_TEXT_LIMITS, isTag, normalizeTag} from '@bible-center/core';
import {Button, Pill, TextInput, UnstyledButton} from '@mantine/core';
import classes from './Board.module.scss';

interface TagFieldProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  /** The tags already on the board, offered for this item. */
  suggestions: readonly string[];
  /** What search on the board finds this kind of item by. */
  searchHelp?: string;
}

/** How many of the board's tags are offered at once. */
const SUGGESTION_COUNT = 8;

/** An item's tags: typed and added with Enter, a comma or Add, or picked from the board's. */
export function TagField({
  tags,
  onChange,
  suggestions,
  searchHelp = 'Search on the board finds items by their tags, as well as their text, captions and references.',
}: TagFieldProps) {
  const [draft, setDraft] = useState('');
  const name = normalizeTag(draft);
  const isFull = tags.length >= BOARD_LIMITS.tagsPerItem;
  const canAdd = isTag(name) && !tags.includes(name) && !isFull;
  const offered = isFull ? [] : suggestions.filter((tag) => !tags.includes(tag)).slice(0, SUGGESTION_COUNT);

  function add(tag: string) {
    onChange([...tags, tag]);
    setDraft('');
  }

  return (
    <div className={classes.field}>
      <label className={classes.label} htmlFor="item-tag">
        Tags <span className={classes.optional}>(optional)</span>
      </label>
      {tags.length > 0 && (
        <Pill.Group className={classes.tagList}>
          {tags.map((tag) => (
            <Pill
              key={tag}
              size="lg"
              withRemoveButton
              // Mantine leaves the remove button out of the keyboard and screen readers; it is the only way to remove a tag.
              removeButtonProps={{'aria-label': `Remove the tag ${tag}`, 'aria-hidden': false, 'tabIndex': 0}}
              onRemove={() => onChange(tags.filter((other) => other !== tag))}
            >
              {tag}
            </Pill>
          ))}
        </Pill.Group>
      )}
      <div className={classes.tagRow}>
        <TextInput
          id="item-tag"
          className={classes.tagInput}
          size="md"
          placeholder="Type a tag and press Enter"
          maxLength={BOARD_TEXT_LIMITS.tag}
          value={draft}
          disabled={isFull}
          aria-describedby="item-tag-help"
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();

              if (canAdd) {
                add(name);
              }
            }
          }}
        />
        <Button variant="default" size="md" disabled={!canAdd} onClick={() => add(name)}>
          Add
        </Button>
      </div>
      <p className={classes.help} id="item-tag-help">
        {isFull ? 'An item can have up to 10 tags. Remove one to add another.' : searchHelp}
      </p>
      {offered.length > 0 && (
        <div className={classes.suggestions}>
          <span className={classes.help}>On this board:</span>
          {offered.map((tag) => (
            <UnstyledButton
              key={tag}
              className={classes.suggestion}
              aria-label={`Add the tag ${tag}`}
              onClick={() => add(tag)}
            >
              {tag}
            </UnstyledButton>
          ))}
        </div>
      )}
    </div>
  );
}
