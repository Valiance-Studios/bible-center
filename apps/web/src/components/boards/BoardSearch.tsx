import type {PlacedItem, SlotItem} from '@/firebase/boardItems';
import type {BoardTitles, SearchResult} from './itemWords';

import {useState} from 'react';
import {CloseButton, Popover, TextInput, UnstyledButton} from '@mantine/core';
import {itemCount} from './boardWords';
import {ITEM_KIND_NAMES, itemSummary, searchItems, searchTerm} from './itemWords';
import classes from './Board.module.scss';

interface BoardSearchProps {
  items: readonly PlacedItem[];
  slots: readonly SlotItem[];
  /** The owner's boards' titles, so a board link is found by the title of the board it opens. */
  titles: BoardTitles;
  /** Jumps to the item chosen from the results, opening its carousel at it if it is in one. */
  onPick: (result: SearchResult) => void;
}

const SearchIcon = (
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

/**
 * Searches this board's tags, text, captions, references, carousel titles and linked boards' titles, listing what
 * matches to jump to.
 */
export function BoardSearch({items, slots, titles, onPick}: BoardSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const term = searchTerm(query);
  const results = searchItems(items, slots, query, titles);

  function clear() {
    setQuery('');
    setIsOpen(false);
  }

  return (
    <div className={classes.search} role="search">
      <Popover
        opened={isOpen && term.length > 0}
        onChange={setIsOpen}
        position="bottom"
        width="target"
        trapFocus={false}
      >
        <Popover.Target>
          <TextInput
            type="search"
            size="md"
            radius="xl"
            aria-label="Search this board"
            placeholder="Search tags and text"
            leftSection={SearchIcon}
            rightSection={query && <CloseButton aria-label="Clear search" onClick={clear} />}
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                clear();
              }
            }}
          />
        </Popover.Target>
        <Popover.Dropdown className={classes.results}>
          {/* Mantine names the dropdown after the search box, which holds the search itself. */}
          <div role="region" aria-label="Search results">
            <p className={classes.resultsHead} role="status">
              {itemCount(results.length)}
            </p>
            {results.map((result) => {
              const {item} = result;

              return (
                <UnstyledButton
                  key={item.id}
                  className={classes.result}
                  onClick={() => {
                    setIsOpen(false);
                    onPick(result);
                  }}
                >
                  <span className={classes.resultKind}>
                    {ITEM_KIND_NAMES[item.kind]}
                    {result.carousel && result.carousel.kind === 'carousel' && ` in ${result.carousel.title}`}
                  </span>
                  <span className={item.kind === 'verse' ? classes.resultReference : classes.resultMain}>
                    {itemSummary(item, titles)}
                  </span>
                  {item.tags.length > 0 && (
                    <span className={classes.resultTags}>
                      {item.tags.map((tag) => (
                        <span key={tag} className={tag.includes(term) ? classes.matchedTag : classes.tag}>
                          {tag}
                        </span>
                      ))}
                    </span>
                  )}
                </UnstyledButton>
              );
            })}
            {results.length === 0 && (
              <p className={classes.noResults}>
                Nothing on this board matches “{query.trim()}”. Search looks at tags, text, captions, verse references,
                carousel titles and the titles of linked boards.
              </p>
            )}
          </div>
        </Popover.Dropdown>
      </Popover>
    </div>
  );
}
