import type {ReactNode} from 'react';
import type {BoardItemKind, CarouselContent} from '@bible-center/core';
import type {KeyChange} from '@/components/boards/BoardItemView';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';
import type {PreparedPhoto} from '@/components/boards/photoFile';
import type {SearchResult} from '@/components/boards/itemWords';

import {useState} from 'react';
import {Link, useParams} from 'react-router';
import {BOARD_LIMITS} from '@bible-center/core';
import {ActionIcon, Alert, Button, Drawer, Loader, Menu, UnstyledButton} from '@mantine/core';
import {useMediaQuery} from '@mantine/hooks';
import {findTranslation} from '@/bible/translations';
import {SupportContact} from '@/components/SupportContact';
import {ThemeToggle} from '@/components/ThemeToggle';
import {TranslationSelect} from '@/components/TranslationSelect';
import {BoardCanvas} from '@/components/boards/BoardCanvas';
import {BoardLinkEditor} from '@/components/boards/BoardLinkEditor';
import {BOARDS_PATH} from '@/components/boards/boardPaths';
import {BoardSearch} from '@/components/boards/BoardSearch';
import {CarouselEditor} from '@/components/boards/CarouselEditor';
import {centerOn, itemSize, PHONE_START_VIEW, placeInView, START_VIEW} from '@/components/boards/canvasView';
import {DeleteItemDialog} from '@/components/boards/DeleteItemDialog';
import {ItemEditor} from '@/components/boards/ItemEditor';

import {boardTags, childrenIn, ITEM_KIND_NAMES, NEW_ITEM_SIZES, newPhotoSize} from '@/components/boards/itemWords';

import {ItemsFullText} from '@/components/boards/SaveFailure';
import {useBoard} from '@/components/boards/useBoard';
import {useCanvasView} from '@/components/boards/useCanvasView';
import {useLinkedBoards} from '@/components/boards/useLinkedBoards';
import {useAuthStore} from '@/stores/auth';
import {useTranslationStore} from '@/stores/translation';
import classes from '@/components/boards/Board.module.scss';

/** The form open over the board: adding an item of a kind, or editing one. */
type Editor = {kind: BoardItemKind; item?: PlacedItem};

/** Matches `$phone-width` in Board.module.scss. */
const PHONE_QUERY = '(max-width: 900px)';

/** What can be added, as the Add item menu describes it. */
const ADDABLE: {kind: BoardItemKind; description: string; icon: ReactNode}[] = [
  {
    kind: 'photo',
    description: 'Upload a picture, up to 10 MB',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M21 16l-5-5-8 8" />
      </>
    ),
  },
  {
    kind: 'video',
    description: 'Paste a YouTube, Vimeo or Facebook link',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M10 9.5v5l4.5-2.5z" />
      </>
    ),
  },
  {
    kind: 'text',
    description: 'A note in one of five colors',
    icon: <path d="M5 6h14M5 11h14M5 16h9" />,
  },
  {
    kind: 'verse',
    description: 'A verse or verses from one chapter, to read here',
    icon: (
      <>
        <path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z" />
        <path d="M12 6v13.5" />
      </>
    ),
  },
  {
    kind: 'carousel',
    description: 'Several items in one place, to step through',
    icon: (
      <>
        <rect x="6" y="5" width="12" height="14" rx="2" />
        <path d="M3 8v8M21 8v8" />
      </>
    ),
  },
  {
    kind: 'boardLink',
    description: 'Opens another of your boards',
    icon: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h7M17.5 14v7" />,
  },
];

/** The nudge for each new item in a row, so several added at once do not stack exactly. */
const NUDGE = 24;

function KindIcon({children}: {children: ReactNode}) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const BackIcon = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

const PlusIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

function BackLink({isPhone = false}: {isPhone?: boolean}) {
  return (
    <Link
      className={isPhone ? classes.phoneBack : classes.back}
      to={BOARDS_PATH}
      aria-label={isPhone ? 'Back to boards' : 'Back to all boards'}
    >
      {BackIcon}
      {!isPhone && <span>Boards</span>}
    </Link>
  );
}

/** The page around a board that could not be shown, with a way back to the boards. */
function BoardMessage({children}: {children: ReactNode}) {
  return (
    <div className={classes.page}>
      <header className={classes.bar}>
        <BackLink />
      </header>
      <main className={classes.message}>{children}</main>
    </div>
  );
}

function KindOptionText({kind, description}: {kind: BoardItemKind; description: string}) {
  return (
    <>
      <span className={classes.kindName}>{ITEM_KIND_NAMES[kind]}</span>
      <span className={classes.kindDescription}>{description}</span>
    </>
  );
}

interface AddItemProps {
  onPick: (kind: BoardItemKind) => void;
  /** The board holds as many items as it can. */
  isFull: boolean;
}

function AddItemMenu({label, onPick, isFull}: AddItemProps & {label: string}) {
  return (
    <Menu position="bottom-end" width={340}>
      <Menu.Target>
        <Button size="md" leftSection={PlusIcon} className={classes.addButton}>
          {label}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {ADDABLE.map(({kind, description, icon}) => (
          <Menu.Item
            key={kind}
            className={classes.kindOption}
            leftSection={<KindIcon>{icon}</KindIcon>}
            disabled={isFull}
            onClick={() => onPick(kind)}
          >
            <KindOptionText kind={kind} description={description} />
          </Menu.Item>
        ))}
        {isFull && (
          <p className={classes.menuLimit} role="status">
            <ItemsFullText />
          </p>
        )}
      </Menu.Dropdown>
    </Menu>
  );
}

/** On a phone: a round plus beside the search box, opening a sheet of what can be added. */
function AddItemSheet({boardTitle, onPick, isFull}: AddItemProps & {boardTitle: string}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <ActionIcon
        size={44}
        radius="xl"
        className={classes.addIcon}
        aria-label="Add item"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        {PlusIcon}
      </ActionIcon>
      <Drawer
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        position="bottom"
        size="auto"
        title={`Add to ${boardTitle}`}
        classNames={{content: classes.sheet}}
      >
        {ADDABLE.map(({kind, description, icon}) => (
          <UnstyledButton
            key={kind}
            className={classes.sheetOption}
            disabled={isFull}
            onClick={() => {
              setIsOpen(false);
              onPick(kind);
            }}
          >
            <KindIcon>{icon}</KindIcon>
            <span>
              <KindOptionText kind={kind} description={description} />
            </span>
          </UnstyledButton>
        ))}
        {isFull && (
          <p className={classes.menuLimit} role="status">
            <ItemsFullText />
          </p>
        )}
      </Drawer>
    </>
  );
}

/** A board the user can open: its bar, and the items on its paper. */
function BoardView({boardId}: {boardId: string}) {
  const isBlocked = useAuthStore((state) => state.isBlocked);
  const translation = findTranslation(useTranslationStore((state) => state.translationId));
  const isPhone = useMediaQuery(PHONE_QUERY, false, {getInitialValueInEffect: false});
  const board = useBoard(boardId);
  const canvas = useCanvasView(isPhone ? PHONE_START_VIEW : START_VIEW);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<PlacedItem | null>(null);
  const [notice, setNotice] = useState('');
  const [carouselIndexes, setCarouselIndexes] = useState<Record<string, number>>({});
  const {items, slots} = board;
  const linkedBoards = useLinkedBoards(
    board.board?.ownerId ?? '',
    editor?.kind === 'boardLink' || items.some(({kind}) => kind === 'boardLink'),
  );
  const topZ = items.reduce((highest, {z}) => Math.max(highest, z), 0);

  if (board.isLoading) {
    return (
      <BoardMessage>
        <Loader aria-label="Loading the board" />
      </BoardMessage>
    );
  }

  if (board.hasLoadError) {
    return (
      <BoardMessage>
        <Alert color="red" title="This board could not be loaded">
          <p className={classes.alertText}>Check your connection and try again.</p>
          <Button onClick={board.reload}>Try again</Button>
        </Alert>
      </BoardMessage>
    );
  }

  if (!board.board) {
    return (
      <BoardMessage>
        <title>Board not found | Bible Center</title>
        <h1 className={classes.messageTitle}>This board could not be found</h1>
        <p className={classes.messageText}>It may have been deleted, or it belongs to someone else.</p>
      </BoardMessage>
    );
  }

  const {title, itemCount} = board.board;
  const isFull = itemCount >= BOARD_LIMITS.items;
  const tags = boardTags(items, slots);

  function select(id: string | null) {
    setSelectedId(id);
    setNotice('');
  }

  function keyChange(item: PlacedItem, change: KeyChange) {
    board.moveLocally(item.id, (now) =>
      'move' in change
        ? {x: now.x + change.move.dx, y: now.y + change.move.dy}
        : itemSize(now.w + change.resize.dw, now.h + change.resize.dh),
    );
    board.savePlacementSoon(item.id);
  }

  /** Where a new item goes: in the middle of the view, a little apart from the last one added, above the rest. */
  function newPlacement(kind: BoardItemKind, photo?: PreparedPhoto, hasCaption = false) {
    const size = photo ? newPhotoSize(photo, hasCaption) : NEW_ITEM_SIZES[kind];

    return {...placeInView(canvas.view, canvas.viewportSize(), size, (items.length % 5) * NUDGE), z: topZ + 1};
  }

  function added(item: PlacedItem) {
    setSelectedId(item.id);
    setNotice(`Added the ${ITEM_KIND_NAMES[item.kind].toLowerCase()}. Drag it where you like.`);
  }

  async function save(content: ItemContent, itemTags: string[], photo?: PreparedPhoto) {
    if (editor?.item) {
      await board.edit(editor.item, content, itemTags, photo);
      setNotice('Saved.');

      return;
    }

    const hasCaption = content.kind === 'photo' && Boolean(content.caption);

    added(await board.add(content, itemTags, newPlacement(content.kind, photo, hasCaption), photo));
  }

  function pick({item, carousel, index}: SearchResult & {index?: number}) {
    const target = carousel ?? item;

    if (carousel && index !== undefined) {
      setCarouselIndexes((current) => ({...current, [carousel.id]: index}));
    }

    if (!('carouselId' in target)) {
      canvas.setView((view) => centerOn(view, target, canvas.viewportSize()));
      select(target.id);
    }
  }

  const editing = isBlocked
    ? undefined
    : {
        onMove: board.moveLocally,
        onMoved: (id: string) => board.savePlacement(id),
        onKey: keyChange,
        onEdit: (item: PlacedItem) => setEditor({kind: item.kind, item}),
        onFront: (item: PlacedItem) => {
          board.moveLocally(item.id, {z: topZ + 1});
          board.savePlacement(item.id);
        },
        onDelete: (item: PlacedItem) => setDeleting(item),
      };
  const openEditor = (kind: BoardItemKind) => setEditor({kind});
  const search = <BoardSearch items={items} slots={slots} titles={linkedBoards.titles} onPick={pick} />;
  const editingCarousel = editor?.item?.kind === 'carousel' ? editor.item : undefined;

  return (
    <div className={classes.page}>
      <title>{`${title} | Bible Center`}</title>
      <header className={classes.bar}>
        <BackLink isPhone={isPhone} />
        <h1 className={classes.title}>{title}</h1>
        {!isPhone && search}
        <div className={classes.translation}>
          <TranslationSelect isCompact />
        </div>
        <ThemeToggle />
        {!isPhone && !isBlocked && <AddItemMenu label="Add item" onPick={openEditor} isFull={isFull} />}
        {isPhone && (
          <div className={classes.searchRow}>
            {search}
            {!isBlocked && <AddItemSheet boardTitle={title} onPick={openEditor} isFull={isFull} />}
          </div>
        )}
      </header>

      <BoardCanvas
        boardId={boardId}
        items={items}
        slots={slots}
        carouselIndexes={carouselIndexes}
        onCarouselShow={(id, index) => setCarouselIndexes((current) => ({...current, [id]: index}))}
        translation={translation}
        linkedBoards={linkedBoards}
        view={canvas.view}
        setView={canvas.setView}
        viewportRef={canvas.viewportRef}
        viewportSize={canvas.viewportSize}
        zoomBy={canvas.zoomBy}
        selectedId={selectedId}
        onSelect={select}
        editing={editing}
      >
        {items.length === 0 && !isBlocked && (
          <div className={classes.empty}>
            <h2>This board is empty</h2>
            <p>
              Add photos, videos, text, verses and carousels, then drag them anywhere. Tag them to find them again with
              search.
            </p>
            <AddItemMenu label="Add an item" onPick={openEditor} isFull={isFull} />
          </div>
        )}

        {isBlocked && (
          <div className={classes.toast} role="status">
            Your account is blocked, so you cannot change this board.
            <SupportContact />
          </div>
        )}

        {!isBlocked && board.hasSaveError && (
          <div className={classes.toast} role="alert">
            A change could not be saved, so the board shows what was saved last. Check your connection and try again.
            <UnstyledButton className={classes.toastAction} onClick={board.dismissSaveError}>
              Dismiss
            </UnstyledButton>
          </div>
        )}

        {!isBlocked && !board.hasSaveError && notice && (
          <p className={classes.toast} role="status">
            {notice}
          </p>
        )}
      </BoardCanvas>

      {editor && editor.kind === 'carousel' && (
        <CarouselEditor
          boardId={boardId}
          carousel={editingCarousel}
          savedChildren={editingCarousel ? childrenIn(slots, editingCarousel.id) : []}
          itemCount={itemCount}
          boardTags={tags}
          translation={translation}
          photoBytes={board.photoBytes}
          newItemId={board.newItemId}
          onSave={async (carouselTitle, children) => {
            const carousel: PlacedItem & CarouselContent = editingCarousel
              ? {...editingCarousel, title: carouselTitle}
              : {id: board.newItemId(), tags: [], kind: 'carousel', title: carouselTitle, ...newPlacement('carousel')};

            await board.saveCarousel(carousel, children);

            if (editingCarousel) {
              setNotice('Saved.');
            } else {
              added(carousel);
            }
          }}
          onClose={() => setEditor(null)}
        />
      )}

      {editor && editor.kind === 'boardLink' && (
        <BoardLinkEditor
          boardId={boardId}
          item={editor.item?.kind === 'boardLink' ? editor.item : undefined}
          linkedBoards={linkedBoards}
          boardTags={tags}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}

      {editor && editor.kind !== 'carousel' && editor.kind !== 'boardLink' && (
        <ItemEditor
          boardId={boardId}
          kind={editor.kind}
          item={editor.item?.kind === 'carousel' || editor.item?.kind === 'boardLink' ? undefined : editor.item}
          boardTags={tags}
          translation={translation}
          photoBytes={board.photoBytes}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}

      {deleting && (
        <DeleteItemDialog
          item={deleting}
          carouselItems={childrenIn(slots, deleting.id)}
          onConfirm={async () => {
            await board.remove(deleting);
            select(null);
            setNotice('Deleted.');
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/** One of a signed-in user's boards, filling the window under its own bar. */
export function BoardPage() {
  const {boardId = ''} = useParams();
  const status = useAuthStore((state) => state.status);

  if (status === 'loading') {
    return (
      <BoardMessage>
        <Loader aria-label="Loading" />
      </BoardMessage>
    );
  }

  if (status !== 'allowed') {
    return (
      <BoardMessage>
        <title>Boards | Bible Center</title>
        <p className={classes.messageText}>
          {status === 'signedOut' ? 'Sign in to see your boards.' : 'Your account cannot keep boards yet.'}
        </p>
        <Button component={Link} to="/sign-in" radius="xl" size="md">
          {status === 'signedOut' ? 'Sign in' : 'Account status'}
        </Button>
      </BoardMessage>
    );
  }

  return <BoardView key={boardId} boardId={boardId} />;
}
