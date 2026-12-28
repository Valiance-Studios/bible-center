import type {PrintedBoard} from '@/components/boards/print/PrintSheet';
import type {SampleBoard} from '@/components/boards/sample/sampleBoards';

import {useState} from 'react';
import {Link, useParams} from 'react-router';
import {Button} from '@mantine/core';
import {findTranslation} from '@/bible/translations';
import {ThemeToggle} from '@/components/ThemeToggle';
import {TranslationSelect} from '@/components/TranslationSelect';
import {BoardCanvas} from '@/components/boards/BoardCanvas';
import {BackLink, BoardMessage} from '@/components/boards/BoardFrame';
import {BOARDS_PATH} from '@/components/boards/boardPaths';
import {BoardSearch} from '@/components/boards/BoardSearch';
import {keyPlacement, topOf} from '@/components/boards/placedItems';
import {BoardPrint} from '@/components/boards/print/BoardPrint';
import {PrintButton} from '@/components/boards/print/PrintButton';
import {useBoardPrint} from '@/components/boards/print/useBoardPrint';
import {SAMPLE_BOARDS} from '@/components/boards/sample/sampleBoards';
import {loadSamplePhoto, SAMPLE_LINKS, useSampleBoard} from '@/components/boards/sample/useSampleBoard';
import {useBoardBrowsing} from '@/components/boards/useBoardBrowsing';
import {PhotoLoaderContext} from '@/components/boards/usePhotoFile';
import {useAuthStore} from '@/stores/auth';
import {useTranslationStore} from '@/stores/translation';
import classes from '@/components/boards/Board.module.scss';

/** What someone who likes the sample can do next, or null while that is unknown or they can do nothing. */
function useNextStep(): {to: string; label: string; shortLabel: string} | null {
  const status = useAuthStore((state) => state.status);
  const isBlocked = useAuthStore((state) => state.isBlocked);

  switch (status) {
    case 'loading':
      return null;
    case 'signedOut':
      return {to: '/sign-in', label: 'Sign in to make boards', shortLabel: 'Sign in'};
    case 'allowed':
      return isBlocked ? null : {to: BOARDS_PATH, label: 'Start your own board', shortLabel: 'Start your own'};
    default:
      return {to: '/sign-in', label: 'Account status', shortLabel: 'Account status'};
  }
}

/** A sample board to try: everything a board does but adding, editing and deleting, with nothing saved. */
function SampleBoardView({sample}: {sample: SampleBoard}) {
  const translation = findTranslation(useTranslationStore((state) => state.translationId));
  const nextStep = useNextStep();
  const board = useSampleBoard(sample);
  const browsing = useBoardBrowsing();
  const printing = useBoardPrint();
  const [notice, setNotice] = useState('');
  const {canvas, isPhone} = browsing;
  const {items, slots} = board;
  const printedBoard: PrintedBoard = {
    boardId: sample.id,
    title: sample.title,
    items,
    slots,
    carouselIndexes: browsing.carouselIndexes,
    translation,
    linkedBoards: SAMPLE_LINKS,
  };
  const printButton = <PrintButton isDisabled={items.length === 0} onClick={() => printing.choose()} />;

  function select(id: string | null) {
    browsing.setSelectedId(id);
    setNotice('');
  }

  const search = (
    <BoardSearch
      items={items}
      slots={slots}
      titles={SAMPLE_LINKS.titles}
      onPick={(result) => select(browsing.jumpTo(result))}
    />
  );

  return (
    <div className={classes.page}>
      <title>{`${sample.title} | Bible Center`}</title>
      <header className={classes.bar}>
        <BackLink isPhone={isPhone} />
        <h1 className={classes.title}>{sample.title}</h1>
        <span className={classes.sampleTag}>Sample</span>
        {!isPhone && search}
        <div className={classes.translation}>
          <TranslationSelect isCompact />
        </div>
        {!isPhone && printButton}
        <ThemeToggle />
        {!isPhone && nextStep && (
          <Button component={Link} to={nextStep.to} size="md" className={classes.addButton}>
            {nextStep.label}
          </Button>
        )}
        {isPhone && (
          <div className={classes.searchRow}>
            {search}
            {printButton}
          </div>
        )}
      </header>

      <div className={classes.sampleStrip}>
        <p>
          {isPhone
            ? // Shorter once there is something to put back, to stay on one line beside it.
              `${board.hasChanged ? '' : 'Try it out. '}Changes are not saved.`
            : 'This is a sample to try out. Move things around as much as you like: changes here are not saved.'}
        </p>
        {board.hasChanged && (
          <Button
            variant="subtle"
            className={classes.stripAction}
            onClick={() => {
              board.reset();
              browsing.setSelectedId(null);
              setNotice('Everything is back where it started.');
            }}
          >
            Put everything back
          </Button>
        )}
        {isPhone && !board.hasChanged && nextStep && (
          <Button component={Link} to={nextStep.to} variant="subtle" className={classes.stripAction}>
            {nextStep.shortLabel}
          </Button>
        )}
      </div>

      <BoardCanvas
        boardId={sample.id}
        items={items}
        slots={slots}
        carouselIndexes={browsing.carouselIndexes}
        onCarouselShow={browsing.showInCarousel}
        translation={translation}
        linkedBoards={SAMPLE_LINKS}
        view={canvas.view}
        setView={canvas.setView}
        viewportRef={canvas.viewportRef}
        viewportSize={canvas.viewportSize}
        zoomBy={canvas.zoomBy}
        selectedId={browsing.selectedId}
        onSelect={select}
        editing={{
          onMove: board.place,
          // Nothing is saved.
          onMoved: () => undefined,
          onKey: (item, change) => board.place(item.id, (now) => keyPlacement(now, change)),
          onFront: (item) => board.place(item.id, {z: topOf(items) + 1}),
          onPrint: (item) => printing.printItem(printedBoard, item),
        }}
      >
        {notice && (
          <p className={classes.toast} role="status">
            {notice}
          </p>
        )}
      </BoardCanvas>

      <BoardPrint board={printedBoard} printing={printing} />
    </div>
  );
}

/** A board that comes with the app, for anyone to try, signed in or not. */
export function SampleBoardPage() {
  const {sampleId = ''} = useParams();
  const sample = SAMPLE_BOARDS.get(sampleId);

  if (!sample) {
    return (
      <BoardMessage>
        <title>Board not found | Bible Center</title>
        <h1 className={classes.messageTitle}>This board could not be found</h1>
        <p className={classes.messageText}>There is no sample board at this address.</p>
      </BoardMessage>
    );
  }

  return (
    <PhotoLoaderContext value={loadSamplePhoto}>
      <SampleBoardView key={sample.id} sample={sample} />
    </PhotoLoaderContext>
  );
}
