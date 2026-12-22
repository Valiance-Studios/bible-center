import type {ReactNode} from 'react';
import type {KeyChange} from '@/components/boards/BoardItemView';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';

import {useState} from 'react';
import {Link, useParams} from 'react-router';
import {Alert, Button, Loader, Menu, UnstyledButton} from '@mantine/core';
import {findTranslation} from '@/bible/translations';
import {SupportContact} from '@/components/SupportContact';
import {ThemeToggle} from '@/components/ThemeToggle';
import {TranslationSelect} from '@/components/TranslationSelect';
import {BoardCanvas} from '@/components/boards/BoardCanvas';
import {BOARDS_PATH} from '@/components/boards/boardPaths';
import {BoardSearch} from '@/components/boards/BoardSearch';
import {centerOn, itemSize, placeInView} from '@/components/boards/canvasView';
import {DeleteItemDialog} from '@/components/boards/DeleteItemDialog';
import {ItemEditor} from '@/components/boards/ItemEditor';
import {boardTags, ITEM_KIND_NAMES, NEW_ITEM_SIZES} from '@/components/boards/itemWords';
import {useBoard} from '@/components/boards/useBoard';
import {useCanvasView} from '@/components/boards/useCanvasView';
import {useAuthStore} from '@/stores/auth';
import {useTranslationStore} from '@/stores/translation';
import classes from '@/components/boards/Board.module.scss';

type ItemKind = ItemContent['kind'];

/** The form open over the board: adding an item of a kind, or editing one. */
type Editor = {kind: ItemKind; item?: PlacedItem};

/** What can be added so far, as the Add item menu describes it. Photos, videos and carousels come next. */
const ADDABLE: {kind: ItemKind; description: string; icon: ReactNode}[] = [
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

function BackLink() {
  return (
    <Link className={classes.back} to={BOARDS_PATH} aria-label="Back to all boards">
      {BackIcon}
      <span>Boards</span>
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

function AddItemMenu({label, onPick}: {label: string; onPick: (kind: ItemKind) => void}) {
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
            onClick={() => onPick(kind)}
          >
            <span className={classes.kindName}>{ITEM_KIND_NAMES[kind]}</span>
            <span className={classes.kindDescription}>{description}</span>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

/** A board the user can open: its bar, and the items on its paper. */
function BoardView({boardId}: {boardId: string}) {
  const isBlocked = useAuthStore((state) => state.isBlocked);
  const translation = findTranslation(useTranslationStore((state) => state.translationId));
  const board = useBoard(boardId);
  const canvas = useCanvasView();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<PlacedItem | null>(null);
  const [notice, setNotice] = useState('');
  const {items} = board;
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

  async function save(content: ItemContent, tags: string[]) {
    if (editor?.item) {
      await board.edit(editor.item.id, content, tags);
      setNotice('Saved.');

      return;
    }

    const placement = placeInView(
      canvas.view,
      canvas.viewportSize(),
      NEW_ITEM_SIZES[content.kind],
      (items.length % 5) * NUDGE,
    );
    const added = await board.add(content, tags, {...placement, z: topZ + 1});

    setSelectedId(added.id);
    setNotice(`Added the ${ITEM_KIND_NAMES[content.kind].toLowerCase()}. Drag it where you like.`);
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

  return (
    <div className={classes.page}>
      <title>{`${board.board.title} | Bible Center`}</title>
      <header className={classes.bar}>
        <BackLink />
        <h1 className={classes.title}>{board.board.title}</h1>
        <BoardSearch
          items={items}
          onPick={(item) => {
            canvas.setView((view) => centerOn(view, item, canvas.viewportSize()));
            select(item.id);
          }}
        />
        <div className={classes.translation}>
          <TranslationSelect isCompact />
        </div>
        <ThemeToggle />
        {!isBlocked && <AddItemMenu label="Add item" onPick={(kind) => setEditor({kind})} />}
      </header>

      <BoardCanvas
        items={items}
        translation={translation}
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
            <p>Add text and verses, then drag them anywhere. Tag them to find them again with search.</p>
            <AddItemMenu label="Add an item" onPick={(kind) => setEditor({kind})} />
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

      {editor && (
        <ItemEditor
          kind={editor.kind}
          item={editor.item}
          boardTags={boardTags(items)}
          translation={translation}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}

      {deleting && (
        <DeleteItemDialog
          item={deleting}
          onConfirm={async () => {
            await board.remove(deleting.id);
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
