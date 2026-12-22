import type {PhotoType} from '@bible-center/core';

import {BOARD_LIMITS, PHOTO_TYPES} from '@bible-center/core';

/** A photo ready to upload: made smaller if it was large, with its size and shape known. */
export interface PreparedPhoto {
  file: Blob;
  contentType: PhotoType;
  bytes: number;
  width: number;
  height: number;
}

/** Why a chosen file cannot be added. */
export type PhotoProblem =
  | {type: 'notAPhoto'; name: string}
  | {type: 'tooLarge'; name: string; bytes: number}
  | {type: 'unreadable'; name: string};

export class PhotoFileError extends Error {
  readonly problem: PhotoProblem;

  constructor(problem: PhotoProblem) {
    super(problem.type);
    this.problem = problem;
  }
}

/** The longest side a photo keeps. Larger photos are made smaller before they upload. */
const LONGEST_SIDE = 2048;

/** How closely JPEG and WebP photos are kept, from 0 to 1. */
const QUALITY = 0.85;

const MEGABYTE = 1024 * 1024;

/** A size in megabytes, as the messages say it: "14 MB", or "10.4 MB". */
export function megabytes(bytes: number): string {
  return `${Number((bytes / MEGABYTE).toFixed(1))} MB`;
}

function isPhotoType(type: string): type is PhotoType {
  return (PHOTO_TYPES as readonly string[]).includes(type);
}

function encode(canvas: HTMLCanvasElement, type: PhotoType): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/**
 * Checks a chosen file and draws it again, no larger than `LONGEST_SIDE`. Drawing it again also leaves out what the
 * file carried besides the picture, such as where it was taken. A browser that cannot write WebP gives PNG.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const {name} = file;

  if (!isPhotoType(file.type)) {
    throw new PhotoFileError({type: 'notAPhoto', name});
  }

  if (file.size > BOARD_LIMITS.photoFileBytes) {
    throw new PhotoFileError({type: 'tooLarge', name, bytes: file.size});
  }

  let bitmap: ImageBitmap;

  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoFileError({type: 'unreadable', name});
  }

  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const drawn = await encode(canvas, file.type);

  if (!drawn || !isPhotoType(drawn.type)) {
    throw new PhotoFileError({type: 'unreadable', name});
  }

  if (drawn.size > BOARD_LIMITS.photoFileBytes) {
    throw new PhotoFileError({type: 'tooLarge', name, bytes: drawn.size});
  }

  return {file: drawn, contentType: drawn.type, bytes: drawn.size, width, height};
}

/** What to say about a file that cannot be added. */
export function photoProblemText(problem: PhotoProblem): string {
  switch (problem.type) {
    case 'notAPhoto':
      return `${problem.name} isn't a JPEG, PNG or WebP photo. Choose one of those.`;
    case 'tooLarge':
      return `${problem.name} is ${megabytes(problem.bytes)}. Choose a photo of up to 10 MB.`;
    case 'unreadable':
      return `${problem.name} could not be opened as a photo. Choose another.`;
  }
}
