import type {KeyboardEvent} from 'react';
import type {PhotoContent, VerseContent, VideoContent} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {ChildContent, PlacedItem, SlotItem} from '@/firebase/boardItems';

import {useState} from 'react';
import {Link} from 'react-router';
import {referenceOf} from '@bible-center/core';
import {Loader, UnstyledButton} from '@mantine/core';
import {referencePath} from '@/bible/paths';
import {useSpanText} from '@/bible/useSpanText';
import {KEY_STEP} from './canvasView';
import {ITEM_KIND_NAMES, itemLabel, itemSummary, verseItemReference} from './itemWords';
import {BlobImage} from './BlobImage';
import {tintClass} from './tints';
import {usePhotoFile} from './usePhotoFile';
import {VersePassage} from './VersePassage';
import {VideoStill} from './VideoStill';
import {VIDEO_PROVIDER_NAMES, videoEmbedUrl} from './videoLinks';
import classes from './Board.module.scss';

/** What the keyboard asks of an item: to move or resize by so many board pixels. */
export type KeyChange = {move: {dx: number; dy: number}} | {resize: {dw: number; dh: number}};

/** A carousel's items, and which one it shows. */
export interface CarouselShown {
  items: readonly SlotItem[];
  index: number;
  onShow: (index: number) => void;
}

interface BoardItemViewProps {
  boardId: string;
  item: PlacedItem;
  /** For a carousel: its items, and which it shows. */
  carousel?: CarouselShown;
  translation: TranslationProvider;
  isSelected: boolean;
  /** The board's zoom, so the tools above a selected item stay the same size on screen. */
  zoom: number;
  /** Leave out for an account that cannot change its boards. */
  actions?: {
    onSelect: () => void;
    onDeselect: () => void;
    onKey: (change: KeyChange) => void;
    onEdit: () => void;
    onFront: () => void;
    onDelete: () => void;
  };
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const GripIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="6" r="1.6" />
    <circle cx="15" cy="6" r="1.6" />
    <circle cx="9" cy="12" r="1.6" />
    <circle cx="15" cy="12" r="1.6" />
    <circle cx="9" cy="18" r="1.6" />
    <circle cx="15" cy="18" r="1.6" />
  </svg>
);

const PencilIcon = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
);

const PlayIcon = (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
);

function ArrowIcon({path}: {path: string}) {
  return (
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
      <path d={path} />
    </svg>
  );
}

function VerseBody({item, translation}: {item: VerseContent; translation: TranslationProvider}) {
  const {passage} = useSpanText(item, translation);
  const reference = referenceOf(item);

  return (
    <div className={classes.verse}>
      <VersePassage
        reference={
          reference ? (
            <Link className={classes.verseReference} to={referencePath(reference)}>
              {verseItemReference(item)}
            </Link>
          ) : null
        }
        translation={translation.abbreviation}
        sections={passage.sections}
        isPending={passage.isPending}
        isError={passage.isError}
      />
    </div>
  );
}

function PhotoBody({boardId, itemId, photo}: {boardId: string; itemId: string; photo: PhotoContent}) {
  const {file, isError} = usePhotoFile(boardId, itemId);

  return (
    <figure className={classes.photo}>
      <div className={classes.picture}>
        {file ? (
          <BlobImage file={file} alt={photo.alt} />
        ) : isError ? (
          <p className={classes.pictureProblem}>The photo could not be loaded.</p>
        ) : (
          <Loader size="sm" aria-label={`Loading ${photo.alt}`} />
        )}
      </div>
      {photo.caption && <figcaption className={classes.caption}>{photo.caption}</figcaption>}
    </figure>
  );
}

/** A video, shown as a still until Play is pressed, so nothing loads from its provider before then. */
function VideoBody({video}: {video: VideoContent}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const provider = VIDEO_PROVIDER_NAMES[video.provider];

  return (
    <>
      <div className={classes.video}>
        {isPlaying ? (
          <iframe
            className={classes.player}
            src={videoEmbedUrl(video)}
            title={itemSummary(video)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <>
            <VideoStill video={video} />
            <span className={classes.provider}>{provider}</span>
            <UnstyledButton
              className={classes.play}
              aria-label={`Play ${itemSummary(video)}`}
              onClick={() => setIsPlaying(true)}
            >
              {PlayIcon}
            </UnstyledButton>
          </>
        )}
      </div>
      {video.caption && <p className={classes.caption}>{video.caption}</p>}
    </>
  );
}

/** What an item shows inside its frame: everything but a carousel, which shows one of these at a time. */
function ItemBody({
  boardId,
  itemId,
  content,
  translation,
}: {
  boardId: string;
  itemId: string;
  content: ChildContent;
  translation: TranslationProvider;
}) {
  switch (content.kind) {
    case 'text':
      return <p className={classes.note}>{content.text}</p>;
    case 'verse':
      return <VerseBody item={content} translation={translation} />;
    case 'photo':
      return <PhotoBody boardId={boardId} itemId={itemId} photo={content} />;
    case 'video':
      return <VideoBody video={content} />;
  }
}

/** A carousel: its title, the item it shows, and arrows and dots that step through them, wrapping around. */
function CarouselBody({
  boardId,
  title,
  carousel,
  translation,
}: {
  boardId: string;
  title: string;
  carousel: CarouselShown;
  translation: TranslationProvider;
}) {
  const {items, onShow} = carousel;
  const count = items.length;
  const index = Math.min(Math.max(carousel.index, 0), Math.max(count - 1, 0));
  const shown = items[index];
  const step = (by: number) => onShow((index + by + count) % count);

  return (
    <>
      <div className={classes.carouselHead}>
        <h2 className={classes.carouselTitle}>{title}</h2>
        {count > 0 && (
          <span className={classes.carouselPosition}>
            {index + 1} of {count}
          </span>
        )}
      </div>
      <div className={[classes.carouselBody, shown?.kind === 'text' ? tintClass(shown.color) : ''].join(' ')}>
        {shown ? (
          <ItemBody key={shown.id} boardId={boardId} itemId={shown.id} content={shown} translation={translation} />
        ) : (
          <p className={classes.note}>Nothing in this carousel yet.</p>
        )}
      </div>
      {count > 1 && (
        <div className={classes.carouselFoot}>
          <UnstyledButton className={classes.arrow} aria-label={`Previous in ${title}`} onClick={() => step(-1)}>
            <ArrowIcon path="M15 18l-6-6 6-6" />
          </UnstyledButton>
          <div className={classes.dots}>
            {items.map((child, position) => (
              <UnstyledButton
                key={child.id}
                className={classes.dot}
                aria-label={`${position + 1} of ${count}: ${ITEM_KIND_NAMES[child.kind]}, ${itemSummary(child)}`}
                aria-current={position === index}
                onClick={() => onShow(position)}
              >
                <span />
              </UnstyledButton>
            ))}
          </div>
          <UnstyledButton className={classes.arrow} aria-label={`Next in ${title}`} onClick={() => step(1)}>
            <ArrowIcon path="M9 18l6-6-6-6" />
          </UnstyledButton>
        </div>
      )}
    </>
  );
}

/** One item on the board. Selecting it shows its tools and the handle that resizes it. */
export function BoardItemView({boardId, item, carousel, translation, isSelected, zoom, actions}: BoardItemViewProps) {
  const label = itemLabel(item);
  const tint = item.kind === 'text' ? tintClass(item.color) : '';
  const counterZoom = {transform: `scale(${(1 / zoom).toFixed(3)})`};

  function keyChange(event: KeyboardEvent, resizeOnly: boolean) {
    const arrow = ARROWS[event.key];

    if (arrow) {
      event.preventDefault();
      const [x, y] = arrow;

      actions?.onKey(
        event.shiftKey || resizeOnly
          ? {resize: {dw: x * KEY_STEP, dh: y * KEY_STEP}}
          : {move: {dx: x * KEY_STEP, dy: y * KEY_STEP}},
      );
    } else if (event.key === 'Escape') {
      if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.blur();
      }

      actions?.onDeselect();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      actions?.onDelete();
    }
  }

  return (
    <article
      className={[classes.item, tint, isSelected ? classes.selected : ''].join(' ')}
      data-item={item.id}
      aria-label={label}
      style={{left: item.x, top: item.y, width: item.w, height: item.h, zIndex: item.z}}
    >
      {actions && (
        <UnstyledButton
          className={classes.grip}
          data-grip
          aria-label={`Move ${label}. Arrow keys move it, Shift and arrow keys resize it.`}
          onFocus={actions.onSelect}
          onKeyDown={(event) => keyChange(event, false)}
        >
          {GripIcon}
        </UnstyledButton>
      )}

      <div className={classes.clip}>
        {item.kind === 'carousel' ? (
          <CarouselBody
            boardId={boardId}
            title={item.title}
            carousel={carousel ?? {items: [], index: 0, onShow: () => undefined}}
            translation={translation}
          />
        ) : (
          <ItemBody boardId={boardId} itemId={item.id} content={item} translation={translation} />
        )}
      </div>

      {actions && isSelected && (
        <>
          <div className={classes.tools} role="toolbar" aria-label={`Actions for ${label}`} style={counterZoom}>
            <UnstyledButton className={classes.tool} onClick={actions.onEdit}>
              {PencilIcon}
              Edit and tag
            </UnstyledButton>
            <UnstyledButton className={classes.tool} onClick={actions.onFront}>
              Bring to front
            </UnstyledButton>
            <UnstyledButton className={classes.dangerTool} onClick={actions.onDelete}>
              Delete
            </UnstyledButton>
          </div>
          <UnstyledButton
            className={classes.resize}
            data-resize
            aria-label={`Resize ${label}`}
            style={counterZoom}
            onKeyDown={(event) => keyChange(event, true)}
          >
            <span />
          </UnstyledButton>
        </>
      )}
    </article>
  );
}
