import type {DragEvent} from 'react';
import type {HighlightColor} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {ChildContent} from '@/firebase/boardItems';
import type {PreparedPhoto} from './photoFile';
import type {SaveFailureKind} from './SaveFailure';

import {useState} from 'react';

import {BOARD_TEXT_LIMITS, HIGHLIGHT_COLORS} from '@bible-center/core';

import {
  Button,
  CheckIcon,
  ColorSwatch,
  FileButton,
  Group,
  Loader,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core';

import {useReferenceSpan} from '@/bible/useReferenceSpan';
import {HIGHLIGHT_COLOR_NAMES, highlightCssColor} from '@/components/highlightColors';
import {BlobImage} from './BlobImage';
import {verseItemReference} from './itemWords';
import {megabytes, PhotoFileError, photoProblemText, preparePhoto} from './photoFile';
import {PHOTOS_FULL_TEXT, SaveFailure, saveFailureOf} from './SaveFailure';
import {TagField} from './TagField';
import {tintClass} from './tints';
import {usePhotoFile} from './usePhotoFile';
import {VersePassage} from './VersePassage';
import {VideoStill} from './VideoStill';
import {parseVideoLink, VIDEO_PROVIDER_NAMES, videoPageUrl} from './videoLinks';
import classes from './Board.module.scss';

export type ChildKind = ChildContent['kind'];

/** What the form starts from when it edits an item. */
export interface ContentFormStart {
  id: string;
  content: ChildContent;
  tags: string[];
  /** A photo chosen in this form before, not uploaded yet, which goes on to `onSubmit` unless another is chosen. */
  photo?: PreparedPhoto;
  /** Whether its photo is saved, so it can be read to show it. */
  isSaved: boolean;
}

interface ContentFormProps {
  boardId: string;
  kind: ChildKind;
  /** The item being edited; leave out to add one. */
  start?: ContentFormStart;
  boardTags: readonly string[];
  translation: TranslationProvider;
  /** How large this item's photo may be within the account's 1 GB, or undefined while that is read. */
  photoRoom: number | undefined;
  submitLabel: string;
  cancelLabel: string;
  onCancel: () => void;
  /** Resolves once done, or rejects to say it could not be saved. */
  onSubmit: (content: ChildContent, tags: string[], photo?: PreparedPhoto) => Promise<void> | void;
}

const PRIVACY_NOTES: Record<keyof typeof VIDEO_PROVIDER_NAMES, string> = {
  youtube:
    'Its still image comes from YouTube. The video plays from youtube-nocookie.com, and only once Play is pressed.',
  vimeo: 'Nothing loads from Vimeo until Play is pressed.',
  facebook:
    'Nothing loads from Facebook until Play is pressed. Facebook may then set cookies, as its privacy policy describes.',
};

/** The digits of a verse id that name its book and chapter. */
function chapterOf(verseId: string): string {
  return verseId.slice(0, 5);
}

const PhotoIcon = (
  <svg
    width="32"
    height="32"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M21 16l-5-5-8 8" />
  </svg>
);

const PlayMark = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.5v13l11-6.5z" />
  </svg>
);

function ColorChoice({color, onChoose}: {color: HighlightColor; onChoose: (color: HighlightColor) => void}) {
  return (
    <div className={classes.field}>
      <span className={classes.label} id="item-color">
        Color
      </span>
      <div className={classes.swatches} role="radiogroup" aria-labelledby="item-color">
        {HIGHLIGHT_COLORS.map((option) => (
          <UnstyledButton
            key={option}
            className={classes.swatch}
            role="radio"
            aria-checked={option === color}
            aria-label={HIGHLIGHT_COLOR_NAMES[option]}
            onClick={() => onChoose(option)}
          >
            <ColorSwatch component="span" color={highlightCssColor(option)} size={30} className={classes.swatchDot}>
              {option === color && <CheckIcon size={12} />}
            </ColorSwatch>
          </UnstyledButton>
        ))}
      </div>
    </div>
  );
}

/** The chosen photo: one just chosen, from its file, or the saved one. */
function PhotoPreview({
  boardId,
  itemId,
  chosen,
  isSaved,
  alt,
}: {
  boardId: string;
  itemId: string;
  chosen: PreparedPhoto | undefined;
  isSaved: boolean;
  alt: string;
}) {
  const saved = usePhotoFile(boardId, itemId, isSaved && !chosen);
  const file = chosen?.file ?? saved.file;
  const label = alt.trim() ? `The chosen photo: ${alt.trim()}` : 'The chosen photo';

  return (
    <div className={classes.photoPreview}>
      {file ? (
        <BlobImage file={file} alt={label} />
      ) : saved.isError ? (
        <p className={classes.pictureProblem}>The photo could not be loaded.</p>
      ) : (
        <Loader size="sm" aria-label="Loading the photo" />
      )}
    </div>
  );
}

/** The fields for one item that is not a carousel, its tags, and the buttons that save it or go back. */
export function ContentForm({
  boardId,
  kind,
  start,
  boardTags,
  translation,
  photoRoom,
  submitLabel,
  cancelLabel,
  onCancel,
  onSubmit,
}: ContentFormProps) {
  const initial = start?.content;
  const [text, setText] = useState(initial?.kind === 'text' ? initial.text : '');
  const [color, setColor] = useState<HighlightColor>(initial?.kind === 'text' ? initial.color : 'yellow');
  const [referenceText, setReferenceText] = useState(initial?.kind === 'verse' ? verseItemReference(initial) : '');
  const [link, setLink] = useState(initial?.kind === 'video' ? videoPageUrl(initial) : '');
  const [caption, setCaption] = useState(
    initial?.kind === 'photo' || initial?.kind === 'video' ? (initial.caption ?? '') : '',
  );
  const [alt, setAlt] = useState(initial?.kind === 'photo' ? initial.alt : '');
  const [chosen, setChosen] = useState<PreparedPhoto | undefined>(start?.photo);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [tags, setTags] = useState(start?.tags ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<SaveFailureKind | null>(null);
  const {
    span,
    title,
    passage,
    problem: referenceProblem,
  } = useReferenceSpan(kind === 'verse' ? referenceText : '', translation);
  const isOneChapter = span !== null && chapterOf(span.startVerse) === chapterOf(span.endVerse);
  const verseProblem =
    span && !isOneChapter
      ? 'A verse item holds verses from one chapter. Add another verse item for the next chapter.'
      : referenceProblem;
  const video = kind === 'video' ? parseVideoLink(link) : null;
  const savedPhoto = initial?.kind === 'photo' ? initial : null;
  const hasPhoto = Boolean(chosen ?? savedPhoto);
  const isPhotosFull = photoRoom !== undefined && photoRoom <= 0 && !hasPhoto;
  const content = contentOf();

  function contentOf(): ChildContent | null {
    const trimmedCaption = caption.trim() ? {caption: caption.trim()} : {};

    switch (kind) {
      case 'text':
        return text.trim() ? {kind, text: text.trim(), color} : null;
      case 'verse':
        return span && isOneChapter ? {kind, startVerse: span.startVerse, endVerse: span.endVerse} : null;
      case 'video':
        return video && 'provider' in video ? {kind, ...video, ...trimmedCaption} : null;
      case 'photo': {
        const photo = chosen ?? savedPhoto;

        return photo && alt.trim()
          ? {kind, bytes: photo.bytes, contentType: photo.contentType, alt: alt.trim(), ...trimmedCaption}
          : null;
      }
    }
  }

  async function choose(file: File | null) {
    if (!file) {
      return;
    }

    setPhotoProblem(null);
    setIsPreparing(true);

    try {
      const prepared = await preparePhoto(file);

      if (photoRoom !== undefined && prepared.bytes > photoRoom) {
        setPhotoProblem(
          photoRoom <= 0
            ? PHOTOS_FULL_TEXT
            : `This photo is ${megabytes(prepared.bytes)}, and your photos have ${megabytes(photoRoom)} left of the 1 GB one account can keep. Delete some photos from your boards to make room.`,
        );
      } else {
        setChosen(prepared);
      }
    } catch (error) {
      setPhotoProblem(error instanceof PhotoFileError ? photoProblemText(error.problem) : String(error));
    } finally {
      setIsPreparing(false);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();

    if (!isPhotosFull) {
      void choose(event.dataTransfer.files[0] ?? null);
    }
  }

  async function save() {
    if (!content) {
      return;
    }

    setFailure(null);
    setIsSaving(true);

    try {
      await onSubmit(content, tags, chosen);
    } catch (error) {
      setFailure(await saveFailureOf(error));
      setIsSaving(false);
    }
  }

  return (
    <form
      className={classes.form}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {kind === 'photo' && (
        <>
          {hasPhoto ? (
            <div className={classes.field}>
              <PhotoPreview
                boardId={boardId}
                itemId={start?.id ?? ''}
                chosen={chosen}
                isSaved={Boolean(start?.isSaved)}
                alt={alt}
              />
              <Group>
                <FileButton accept="image/jpeg,image/png,image/webp" onChange={(file) => void choose(file)}>
                  {(props) => (
                    <Button {...props} variant="subtle" size="md" loading={isPreparing}>
                      Choose another photo
                    </Button>
                  )}
                </FileButton>
              </Group>
            </div>
          ) : (
            <div className={classes.drop} onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
              <span className={classes.dropIcon}>{PhotoIcon}</span>
              <FileButton accept="image/jpeg,image/png,image/webp" onChange={(file) => void choose(file)}>
                {(props) => (
                  <Button {...props} size="md" disabled={isPhotosFull} loading={isPreparing}>
                    Choose a photo
                  </Button>
                )}
              </FileButton>
              <p>Or drop one here. JPEG, PNG or WebP, up to 10 MB. Large photos are made smaller before they upload.</p>
            </div>
          )}
          {isPhotosFull && (
            <p className={classes.limit} role="status">
              {PHOTOS_FULL_TEXT}
            </p>
          )}
          {photoProblem && (
            <p className={classes.problem} role="alert">
              {photoProblem}
            </p>
          )}
          <TextInput
            label="Description"
            description="Say what the photo shows, for people who can't see it. Required."
            inputWrapperOrder={['label', 'input', 'description']}
            size="md"
            maxLength={BOARD_TEXT_LIMITS.alt}
            value={alt}
            onChange={(event) => setAlt(event.currentTarget.value)}
          />
        </>
      )}

      {kind === 'video' && (
        <>
          <TextInput
            label="Link to the video"
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            size="md"
            value={link}
            description={video && 'problem' in video ? undefined : 'YouTube, Vimeo and Facebook videos can be added.'}
            error={
              video && 'problem' in video && video.problem === 'notAVideo'
                ? "This link isn't to a YouTube, Vimeo or Facebook video. Copy the link from the video's Share button."
                : video && 'problem' in video
                  ? 'Short Facebook links don’t say which video they are. Open the video on Facebook and copy the address from the browser.'
                  : undefined
            }
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            onChange={(event) => setLink(event.currentTarget.value)}
            data-autofocus
          />
          {video && 'provider' in video && (
            <div className={classes.field}>
              <div
                className={classes.videoPreview}
                role="img"
                aria-label={`A ${VIDEO_PROVIDER_NAMES[video.provider]} video, shown as a still until it is played`}
              >
                <VideoStill video={video} />
                <span className={classes.provider}>{VIDEO_PROVIDER_NAMES[video.provider]}</span>
                <span className={classes.playMark}>{PlayMark}</span>
              </div>
              <p className={classes.help}>{PRIVACY_NOTES[video.provider]}</p>
            </div>
          )}
        </>
      )}

      {(kind === 'photo' || kind === 'video') && (
        <TextInput
          label={
            <>
              Caption <span className={classes.optional}>(optional)</span>
            </>
          }
          size="md"
          maxLength={BOARD_TEXT_LIMITS.caption}
          value={caption}
          onChange={(event) => setCaption(event.currentTarget.value)}
        />
      )}

      {kind === 'text' && (
        <>
          <Textarea
            label="Text"
            description="Plain text, up to 2,000 characters."
            inputWrapperOrder={['label', 'input', 'description']}
            size="md"
            autosize
            minRows={5}
            maxRows={12}
            maxLength={BOARD_TEXT_LIMITS.text}
            classNames={{input: tintClass(color)}}
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
            data-autofocus
          />
          <ColorChoice color={color} onChoose={setColor} />
        </>
      )}

      {kind === 'verse' && (
        <>
          <TextInput
            label="Reference"
            placeholder="Psalm 23:1–3"
            size="md"
            value={referenceText}
            description={verseProblem ? undefined : 'One verse, or several from the same chapter.'}
            error={verseProblem ?? undefined}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            onChange={(event) => setReferenceText(event.currentTarget.value)}
            data-autofocus
          />
          {span && isOneChapter && (
            <div className={classes.field}>
              <div className={classes.versePreview}>
                <VersePassage
                  reference={<span className={classes.verseReference}>{title}</span>}
                  translation={translation.abbreviation}
                  sections={passage.sections}
                  isPending={passage.isPending}
                  isError={passage.isError}
                />
              </div>
              <p className={classes.help}>Verses show in the translation chosen at the top of the board.</p>
            </div>
          )}
          {passage.isError && (
            <p className={classes.problem}>The verse could not be loaded. Check your connection and try again.</p>
          )}
        </>
      )}

      <TagField tags={tags} onChange={setTags} suggestions={boardTags} />

      {failure && <SaveFailure kind={failure} />}

      <Group justify="flex-end" className={classes.formActions}>
        <Button variant="default" size="md" onClick={onCancel} disabled={isSaving}>
          {cancelLabel}
        </Button>
        <Button type="submit" size="md" disabled={!content || isPreparing || failure === 'blocked'} loading={isSaving}>
          {submitLabel}
        </Button>
      </Group>
    </form>
  );
}
