import type {ReactNode} from 'react';
import type {PhotoContent, VerseContent, VideoContent} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {ChildContent, PlacedItem} from '@/firebase/boardItems';
import type {LinkTargets} from '../useLinkedBoards';
import type {PrintSource, PrintSubject} from './printContents';

import {useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import {useSpanText} from '@/bible/useSpanText';
import {BlobImage} from '../BlobImage';
import {BoardItemView} from '../BoardItemView';
import {childrenIn, itemSummary, verseItemReference} from '../itemWords';
import {tintClass} from '../tints';
import {usePhotoFile} from '../usePhotoFile';
import {VersePassage} from '../VersePassage';
import {VideoStill} from '../VideoStill';
import {VIDEO_PROVIDER_NAMES, videoPageUrl, videoStillUrl} from '../videoLinks';
import {openPrintWindow} from './openPrintWindow';
import {fitPicture, inLayoutOrder} from './printLayout';
import {whenDrawn} from './whenDrawn';
import boardClasses from '../Board.module.scss';
import classes from './PrintSheet.module.scss';

/** A board as it is printed. */
export interface PrintedBoard extends PrintSource {
  title: string;
  linkedBoards: LinkTargets;
}

function Footer({title, translation}: {title: string; translation: TranslationProvider}) {
  return (
    <div className={classes.footer}>
      <span>
        {title} · {translation.name}
      </span>
      <span>Bible Center</span>
    </div>
  );
}

/** The whole board as it looks on screen, on one page. */
function Picture({board}: {board: PrintedBoard}) {
  const {items, slots, carouselIndexes} = board;
  const {page, left, top, offsetX, offsetY, scale, isLandscape} = fitPicture(items);

  return (
    <>
      <style>{`@page { size: ${isLandscape ? 'landscape' : 'portrait'}; }`}</style>
      <div className={classes.picturePage}>
        <div className={classes.picture} style={{width: page.w, height: page.h}}>
          <div
            className={classes.world}
            style={{
              transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale}) translate(${-left}px, ${-top}px)`,
            }}
          >
            {items.map((item) => (
              <BoardItemView
                key={item.id}
                boardId={board.boardId}
                item={item}
                carousel={
                  item.kind === 'carousel'
                    ? {
                        items: childrenIn(slots, item.id),
                        index: carouselIndexes[item.id] ?? 0,
                        onShow: () => undefined,
                      }
                    : undefined
                }
                translation={board.translation}
                linkedBoards={board.linkedBoards}
                isSelected={false}
                zoom={1}
              />
            ))}
          </div>
        </div>
        <Footer title={board.title} translation={board.translation} />
      </div>
    </>
  );
}

function PhotoEntry({boardId, itemId, photo}: {boardId: string; itemId: string; photo: PhotoContent}) {
  // Already read, or it could not be.
  const {file} = usePhotoFile(boardId, itemId, false);

  return (
    <figure className={classes.photo}>
      {file ? (
        <BlobImage file={file} alt={photo.alt} />
      ) : (
        <p className={classes.small}>The photo could not be loaded: {photo.alt}</p>
      )}
      {photo.caption && <figcaption className={classes.caption}>{photo.caption}</figcaption>}
    </figure>
  );
}

function VerseEntry({verse, translation}: {verse: VerseContent; translation: TranslationProvider}) {
  const {passage} = useSpanText(verse, translation);

  return (
    <div className={classes.verse}>
      <VersePassage
        reference={<span className={boardClasses.verseReference}>{verseItemReference(verse)}</span>}
        translation={translation.abbreviation}
        sections={passage.sections}
        isPending={false}
        // Already read, or it could not be.
        isError={passage.isError || passage.isPending}
      />
    </div>
  );
}

function VideoEntry({video}: {video: VideoContent}) {
  return (
    <div className={classes.video}>
      {videoStillUrl(video) && (
        <div className={classes.still}>
          <VideoStill video={video} />
        </div>
      )}
      <div>
        <p className={classes.small}>Video on {VIDEO_PROVIDER_NAMES[video.provider]}</p>
        {video.caption && <p className={classes.name}>{video.caption}</p>}
        <p className={classes.address}>{videoPageUrl(video)}</p>
      </div>
    </div>
  );
}

function ContentEntry({board, id, content}: {board: PrintedBoard; id: string; content: ChildContent}) {
  switch (content.kind) {
    case 'text':
      return <p className={[classes.text, tintClass(content.color)].join(' ')}>{content.text}</p>;
    case 'verse':
      return <VerseEntry verse={content} translation={board.translation} />;
    case 'photo':
      return <PhotoEntry boardId={board.boardId} itemId={id} photo={content} />;
    case 'video':
      return <VideoEntry video={content} />;
  }
}

/** One item in full: a photo uncropped, a carousel with everything in it, and a video or board link by name. */
function ItemEntry({board, item}: {board: PrintedBoard; item: PlacedItem}) {
  if (item.kind === 'boardLink') {
    const target = board.linkedBoards.targetOf(item.linkedBoardId);
    const isGone = 'problem' in target && target.problem === 'deleted';

    return (
      <div className={classes.whole}>
        <p className={classes.small}>Board</p>
        <p className={classes.name}>
          {isGone ? 'A board that was deleted' : itemSummary(item, board.linkedBoards.titles)}
        </p>
      </div>
    );
  }

  if (item.kind === 'carousel') {
    return (
      <>
        <h2 className={classes.carouselTitle}>{item.title}</h2>
        {childrenIn(board.slots, item.id).map((child) => (
          <div key={child.id} className={classes.child}>
            <ContentEntry board={board} id={child.id} content={child} />
          </div>
        ))}
      </>
    );
  }

  return (
    <div className={classes.whole}>
      <ContentEntry board={board} id={item.id} content={item} />
    </div>
  );
}

/** Pages with the footer at the end of each, as a table's footer is repeated, which browsers do without a script. */
function Pages({board, className = '', children}: {board: PrintedBoard; className?: string; children: ReactNode}) {
  return (
    <div className={[classes.pages, className].join(' ')}>
      <div className={classes.pagesBody}>
        <div className={classes.pagesCell}>{children}</div>
      </div>
      <div className={classes.pagesFoot}>
        <div className={classes.pagesCell}>
          <Footer title={board.title} translation={board.translation} />
        </div>
      </div>
    </div>
  );
}

function SheetContent({board, subject}: {board: PrintedBoard; subject: PrintSubject}) {
  if (subject.item) {
    return (
      <Pages board={board} className={subject.item.kind === 'carousel' ? classes.set : classes.single}>
        <ItemEntry board={board} item={subject.item} />
      </Pages>
    );
  }

  if (subject.layout === 'picture') {
    return <Picture board={board} />;
  }

  return (
    <Pages board={board}>
      <h1 className={classes.title}>{board.title}</h1>
      {inLayoutOrder(board.items).map((item) => (
        <div key={item.id} className={classes.entry}>
          <ItemEntry board={board} item={item} />
        </div>
      ))}
    </Pages>
  );
}

interface PrintSheetProps {
  board: PrintedBoard;
  subject: PrintSubject;
  /** Called once the page is in use again. Pass the same function each time, or it prints again. */
  onDone: () => void;
}

/**
 * What goes on paper, in light colors whatever the theme. It is laid out unseen beside the app, opens the browser's
 * print window once its photos and fonts are drawn, and takes the app's place only on paper.
 */
export function PrintSheet({board, subject, onDone}: PrintSheetProps) {
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const done = new AbortController();

    async function print(element: HTMLElement) {
      await whenDrawn(element);

      if (done.signal.aborted) {
        return;
      }

      openPrintWindow();

      // On phones, `print` returns, and `afterprint` can come, while the preview is still being drawn from this. The
      // next press or key on the page means the print window has gone.
      for (const event of ['pointerdown', 'keydown']) {
        window.addEventListener(event, onDone, {capture: true, once: true, signal: done.signal});
      }
    }

    if (sheet.current) {
      void print(sheet.current);
    }

    return () => done.abort();
  }, [onDone]);

  return createPortal(
    <div ref={sheet} className={classes.sheet} data-mantine-color-scheme="light" data-print-sheet>
      <SheetContent board={board} subject={subject} />
    </div>,
    document.body,
  );
}
