import type {ReactNode} from 'react';
import type {BoardSummary} from '@/firebase/boards';

import {useState} from 'react';
import {Link} from 'react-router';
import {WRITE_LIMITS} from '@bible-center/core';
import {Alert, Button, Loader} from '@mantine/core';
import {BlockedNotice} from '@/components/BlockedNotice';
import {BoardCard} from '@/components/boards/BoardCard';
import {BoardNameDialog} from '@/components/boards/BoardNameDialog';
import {boardPath} from '@/components/boards/boardPaths';
import {DeleteBoardDialog} from '@/components/boards/DeleteBoardDialog';
import {SampleBoardCard} from '@/components/boards/sample/SampleBoardCard';
import {useSampleBoardHidden} from '@/components/boards/sample/useSampleBoardHidden';
import {useBoards} from '@/components/boards/useBoards';
import {SupportContact} from '@/components/SupportContact';
import {useAuthStore} from '@/stores/auth';
import classes from '@/components/boards/Boards.module.scss';

type Dialog = {mode: 'create'} | {mode: 'rename' | 'delete'; board: BoardSummary};

/** What was just done, with the board it was done to, if it is still there to open. */
interface Notice {
  text: string;
  openId?: string;
}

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

/** The page's heading, with the button to start a board beside it once there are some. */
function Heading({action}: {action?: ReactNode}) {
  return (
    <>
      <div className={classes.top}>
        <h1 className={classes.title}>Boards</h1>
        {action}
      </div>
      <p className={classes.intro}>
        Gather photos, videos, notes and verses on a page that goes on in every direction. Only you can see your boards.
      </p>
    </>
  );
}

/** The signed-in user's boards, to open, create, rename and delete, then the sample board unless they hid it. */
function BoardList({uid}: {uid: string}) {
  const isBlocked = useAuthStore((state) => state.isBlocked);
  const boards = useBoards(uid);
  const sample = useSampleBoardHidden(uid);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [now] = useState(() => new Date());
  const isFull = boards.boards.length >= WRITE_LIMITS.boards;

  function open(next: Dialog) {
    setNotice(null);
    setDialog(next);
  }

  async function setSampleHidden(isHidden: boolean) {
    setNotice(isHidden ? {text: 'The sample board is hidden. You can show it again below your boards.'} : null);

    try {
      await sample.setHidden(isHidden);
    } catch {
      setNotice({
        text: `The sample board could not be ${isHidden ? 'hidden' : 'shown'}. Check your connection and try again.`,
      });
    }
  }

  if (boards.isLoading) {
    return (
      <>
        <Heading />
        <Loader className={classes.loader} aria-label="Loading your boards" />
      </>
    );
  }

  if (boards.hasLoadError) {
    return (
      <>
        <Heading />
        <Alert color="red" title="Your boards could not be loaded">
          <p className={classes.alertText}>Check your connection and try again.</p>
          <Button onClick={boards.reload}>Try again</Button>
        </Alert>
      </>
    );
  }

  const hasBoards = boards.boards.length > 0;

  return (
    <>
      <Heading
        action={
          !isBlocked &&
          hasBoards && (
            <Button size="md" leftSection={PlusIcon} onClick={() => open({mode: 'create'})}>
              New board
            </Button>
          )
        }
      />

      {isBlocked && (
        <BlockedNotice>
          Your account is blocked, so you cannot create, rename or delete boards.
          <SupportContact />
        </BlockedNotice>
      )}

      {notice && (
        <p className={classes.notice} role="status">
          {notice.text} {notice.openId && <Link to={boardPath(notice.openId)}>Open it</Link>}
        </p>
      )}

      <div className={classes.grid}>
        {boards.boards.map((board) => (
          <BoardCard
            key={board.id}
            board={board}
            now={now}
            onRename={isBlocked ? undefined : () => open({mode: 'rename', board})}
            onDelete={isBlocked ? undefined : () => open({mode: 'delete', board})}
          />
        ))}
        {!hasBoards && (
          <div className={classes.empty}>
            <h2>No boards yet</h2>
            <p>
              A board holds photos, videos, text, verses and carousels, arranged however you like. Tag what you add, and
              search finds it again.
            </p>
            {!isBlocked && (
              <Button size="md" onClick={() => open({mode: 'create'})}>
                Start a board
              </Button>
            )}
          </div>
        )}
        {sample.isHidden === false && (
          <SampleBoardCard onHide={isBlocked ? undefined : () => void setSampleHidden(true)} />
        )}
      </div>

      {sample.isHidden && !isBlocked && (
        <Button variant="subtle" className={classes.showSample} onClick={() => void setSampleHidden(false)}>
          Show the sample board
        </Button>
      )}

      {dialog?.mode === 'create' && (
        <BoardNameDialog
          isFull={isFull}
          onSave={async (title) => {
            const id = await boards.create(title);

            setNotice({text: `Created ${title}.`, openId: id});
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.mode === 'rename' && (
        <BoardNameDialog
          board={dialog.board}
          isFull={isFull}
          onSave={async (title) => {
            await boards.rename(dialog.board.id, title);
            setNotice({text: `Renamed to ${title}.`});
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.mode === 'delete' && (
        <DeleteBoardDialog
          board={dialog.board}
          onConfirm={async () => {
            await boards.remove(dialog.board.id);
            setNotice({text: `Deleted ${dialog.board.title}.`});
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

/** The sample board on its own, for someone with no boards to list beside it. */
function SampleGrid() {
  return (
    <div className={classes.grid}>
      <SampleBoardCard />
    </div>
  );
}

/**
 * A signed-in user's boards: pages of photos, videos, notes and verses, arranged freely. Everyone else gets the sample
 * board to look around.
 */
export function BoardsPage() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  return (
    <main className={classes.content}>
      <title>Boards | Bible Center</title>
      {status !== 'allowed' && <Heading />}

      {status === 'loading' && <Loader className={classes.loader} aria-label="Loading" />}

      {status === 'signedOut' && (
        <>
          <Button component={Link} to="/sign-in" radius="xl" size="md">
            Sign in to make boards
          </Button>
          <p className={classes.orSample}>Or look around a sample first. You do not need an account.</p>
          <SampleGrid />
        </>
      )}

      {status !== 'loading' && status !== 'signedOut' && status !== 'allowed' && (
        <>
          <p className={classes.body}>Your account cannot keep boards yet.</p>
          <Button component={Link} to="/sign-in" radius="xl" size="md">
            Account status
          </Button>
          <p className={classes.orSample}>You can still look around a sample.</p>
          <SampleGrid />
        </>
      )}

      {status === 'allowed' && user && <BoardList uid={user.uid} />}
    </main>
  );
}
