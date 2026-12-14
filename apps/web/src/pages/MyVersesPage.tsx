import type {AnnotationOrder, AnnotationType} from '@bible-center/core';

import {useState} from 'react';
import {Link, useSearchParams} from 'react-router';
import {collectionIdOf, referenceOf} from '@bible-center/core';
import {Alert, Button, Loader, NativeSelect} from '@mantine/core';
import {useMediaQuery} from '@mantine/hooks';
import {findTranslation} from '@/bible/translations';
import {bookmarkCount, collectionNameOf} from '@/components/collections/collectionNames';
import {useCollections} from '@/components/collections/useCollections';
import {FilterButtons} from '@/components/FilterButtons';
import {AnnotationItem} from '@/components/myVerses/AnnotationItem';
import {CollectionPicker} from '@/components/myVerses/CollectionPicker';
import {DeleteCollectionDialog} from '@/components/myVerses/DeleteCollectionDialog';
import {useAnnotationPages} from '@/components/myVerses/useAnnotationPages';
import {TranslationSelect} from '@/components/TranslationSelect';
import {useAuthStore} from '@/stores/auth';
import {useTranslationStore} from '@/stores/translation';
import classes from './MyVersesPage.module.scss';

type Filter = 'all' | AnnotationType;

const FILTERS: readonly {value: Filter; label: string}[] = [
  {value: 'all', label: 'All'},
  {value: 'highlight', label: 'Highlights'},
  {value: 'bookmark', label: 'Bookmarks'},
  {value: 'note', label: 'Notes'},
];

const ORDERS: readonly {value: AnnotationOrder; label: string}[] = [
  {value: 'recent', label: 'Recently added'},
  {value: 'bible', label: 'Bible order'},
];

/** The URL keeps the filter and order, so they survive opening a verse and coming back. */
const DEFAULT_FILTER: Filter = 'all';
const DEFAULT_ORDER: AnnotationOrder = 'recent';

/** Below this width, the order and translation pickers sit side by side and the full translation names do not fit. */
const COMPACT_PICKERS_QUERY = '(max-width: 520px)';

/** Below this width, the collection's Rename, Delete and New move into a menu. */
const COMPACT_COLLECTION_QUERY = '(max-width: 760px)';

function parseFilter(value: string | null): Filter {
  return FILTERS.find((filter) => filter.value === value)?.value ?? DEFAULT_FILTER;
}

function parseOrder(value: string | null): AnnotationOrder {
  return ORDERS.find((order) => order.value === value)?.value ?? DEFAULT_ORDER;
}

function NothingSaved() {
  return (
    <>
      <p className={classes.body}>
        Verses you highlight, bookmark or add notes to will appear here. To start, open a chapter and select a verse.
      </p>
      <Button component={Link} to="/read" radius="xl" size="md">
        Read the Bible
      </Button>
    </>
  );
}

function SavedVerses({uid}: {uid: string}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const translation = findTranslation(useTranslationStore((state) => state.translationId));
  const isCompact = useMediaQuery(COMPACT_PICKERS_QUERY, false, {getInitialValueInEffect: false});
  const isCompactCollection = useMediaQuery(COMPACT_COLLECTION_QUERY, false, {getInitialValueInEffect: false});
  const filter = parseFilter(searchParams.get('show'));
  const order = parseOrder(searchParams.get('order'));
  const collections = useCollections(uid);
  // The collection in the URL, or the first one when it names none that exists, as after one is deleted.
  const collection =
    filter === 'bookmark'
      ? (collections.collections.find(({id}) => id === searchParams.get('collection')) ??
        collections.collections[0] ??
        null)
      : null;
  // Bookmarks are listed a collection at a time, so with none there is nothing to ask for.
  const isListing = filter !== 'bookmark' || collection !== null;
  const pages = useAnnotationPages(
    isListing ? uid : undefined,
    filter === 'all' ? null : filter,
    collection?.id ?? null,
    order,
  );
  // A blocked account still sees its saved verses, but cannot remove them.
  const isBlocked = useAuthStore((state) => state.isBlocked);
  const [isDeleting, setIsDeleting] = useState(false);
  /** Says what was just deleted, until the person moves on. */
  const [notice, setNotice] = useState('');

  function setParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);

    for (const [name, value] of Object.entries(changes)) {
      if (value === null) {
        next.delete(name);
      } else {
        next.set(name, value);
      }
    }

    setSearchParams(next, {replace: true});
    setNotice('');
  }

  function setParam(name: string, value: string, defaultValue: string) {
    setParams({[name]: value === defaultValue ? null : value});
  }

  async function deleteShown() {
    if (!collection) {
      return;
    }

    const {deletedBookmarks} = await collections.remove(collection.id);

    setParams({collection: null});
    setNotice(
      deletedBookmarks > 0
        ? `Deleted ${collection.name} and its ${bookmarkCount(deletedBookmarks)}.`
        : `Deleted ${collection.name}.`,
    );
  }

  if (pages.hasLoadError || collections.hasLoadError) {
    return (
      <Alert color="red" title="Could not load your verses">
        <p className={classes.alertText}>Check your connection and try again.</p>
        <Button
          onClick={() => {
            pages.reload();
            collections.reload();
          }}
        >
          Try again
        </Button>
      </Alert>
    );
  }

  const isLoading = pages.isLoading || collections.isLoading;

  // With every type shown and nothing loaded, the person has saved nothing at all.
  if (filter === 'all' && !isLoading && pages.annotations.length === 0) {
    return <NothingSaved />;
  }

  const shown = pages.annotations.flatMap((annotation) => {
    const reference = referenceOf(annotation);

    // The rules only accept well-formed verse ids, so this only skips data written some other way.
    return reference ? [{annotation, reference}] : [];
  });
  const filterLabel = FILTERS.find(({value}) => value === filter)?.label ?? '';
  const noneText =
    filter !== 'bookmark'
      ? `You have no ${filterLabel.toLowerCase()} yet.`
      : collection
        ? `Nothing in ${collection.name} yet. Select a verse in the reader, choose Bookmark, and check ${collection.name}.`
        : 'You have no collections. Bookmark a verse in the reader and it is saved to Bookmarks, a new collection you can rename.';

  return (
    <>
      <div className={classes.toolbar}>
        <FilterButtons
          className={classes.filters}
          label="Show"
          options={FILTERS}
          value={filter}
          onChange={(value) => setParam('show', value, DEFAULT_FILTER)}
        />
        <div className={classes.selects}>
          <NativeSelect
            size="md"
            aria-label="Order"
            value={order}
            data={ORDERS.map(({value, label}) => ({value, label}))}
            onChange={(event) => setParam('order', event.currentTarget.value, DEFAULT_ORDER)}
          />
          <TranslationSelect isCompact={isCompact} />
        </div>
      </div>

      {notice && (
        <p className={classes.notice} role="status">
          {notice}
        </p>
      )}

      {filter === 'bookmark' && !collections.isLoading && (
        <CollectionPicker
          collections={collections.collections}
          current={collection}
          onPick={(id) => setParams({collection: id})}
          onRename={(name) => collections.rename(collection?.id ?? '', name)}
          onCreate={async (name) => setParams({collection: await collections.create(name)})}
          onDelete={() => setIsDeleting(true)}
          isCompact={isCompactCollection}
          canChange={!isBlocked}
        />
      )}

      {isLoading && <Loader className={classes.loader} aria-label="Loading your verses" />}

      {!isLoading && shown.length === 0 && <p className={classes.none}>{noneText}</p>}

      {shown.map(({annotation, reference}) => (
        <AnnotationItem
          key={annotation.id}
          annotation={annotation}
          reference={reference}
          translation={translation}
          collectionName={
            annotation.type === 'bookmark'
              ? collectionNameOf(collections.collections, collectionIdOf(annotation))
              : undefined
          }
          showsCollection={filter === 'all'}
          isRemoving={pages.isRemoving}
          onRemove={isBlocked ? undefined : () => pages.remove(annotation.id)}
        />
      ))}

      {pages.hasMoreError && (
        <Alert color="red" mt="md">
          More verses could not be loaded. Check your connection and try again.
        </Alert>
      )}

      {pages.hasMore && (
        <Button
          className={classes.more}
          variant="outline"
          radius="xl"
          size="md"
          loading={pages.isLoadingMore}
          onClick={pages.loadMore}
        >
          Show more
        </Button>
      )}

      {shown.length > 0 && <p className={classes.credit}>{translation.credit}</p>}

      {isDeleting && collection && (
        <DeleteCollectionDialog collection={collection} onConfirm={deleteShown} onClose={() => setIsDeleting(false)} />
      )}
    </>
  );
}

/** Everything a signed-in user has highlighted, bookmarked or added notes to. */
export function MyVersesPage() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  return (
    <main className={classes.content}>
      <title>My verses | Bible Center</title>
      <h1 className={classes.title}>My verses</h1>

      {status === 'loading' && <Loader className={classes.loader} aria-label="Loading" />}

      {status === 'signedOut' && (
        <>
          <p className={classes.body}>Sign in to see the verses you highlight, bookmark and add notes to.</p>
          <Button component={Link} to="/sign-in" radius="xl" size="md">
            Sign in
          </Button>
        </>
      )}

      {status !== 'loading' && status !== 'signedOut' && status !== 'allowed' && (
        <>
          <p className={classes.body}>Your account cannot save verses yet.</p>
          <Button component={Link} to="/sign-in" radius="xl" size="md">
            Account status
          </Button>
        </>
      )}

      {status === 'allowed' && user && <SavedVerses uid={user.uid} />}
    </main>
  );
}
