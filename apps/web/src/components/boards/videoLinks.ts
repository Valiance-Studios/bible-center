import type {VideoProvider} from '@bible-center/core';

import {VIDEO_ID_PATTERNS} from '@bible-center/core';

/** Each provider's name, as the board shows it. */
export const VIDEO_PROVIDER_NAMES: Record<VideoProvider, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  facebook: 'Facebook',
};

/** A video an item can keep: its provider and its id there. */
export interface VideoRef {
  provider: VideoProvider;
  videoId: string;
}

/**
 * What a pasted link is: a video the board can show, a Facebook short link (`fb.watch` or `/share/v/`), whose
 * video id is not in the link, or anything else.
 */
export type VideoLink = VideoRef | {problem: 'facebookShortLink' | 'notAVideo'};

/** The host without `www.`, `m.` or `music.`, lowercase. */
function bareHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^(www|m|music|web)\./, '');
}

function videoOf(provider: VideoProvider, videoId: string | null | undefined): VideoLink {
  return videoId && VIDEO_ID_PATTERNS[provider].test(videoId) ? {provider, videoId} : {problem: 'notAVideo'};
}

function youtubeIdOf(url: URL, host: string): string | null | undefined {
  const [first, second] = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    return first;
  }

  if (first === 'watch') {
    return url.searchParams.get('v');
  }

  return first && ['shorts', 'embed', 'live', 'v'].includes(first) ? second : null;
}

function facebookLinkOf(url: URL): VideoLink {
  const parts = url.pathname.split('/').filter(Boolean);
  const [first, second] = parts;

  if (first === 'share') {
    return {problem: 'facebookShortLink'};
  }

  if (first === 'watch' || first === 'video.php') {
    return videoOf('facebook', url.searchParams.get('v'));
  }

  if (first === 'reel') {
    return videoOf('facebook', second);
  }

  // A page's video: /{page}/videos/{id}, sometimes with a title between: /{page}/videos/{title}/{id}.
  const videos = parts.indexOf('videos');

  return videos > 0
    ? videoOf(
        'facebook',
        parts.slice(videos + 1).find((part: string) => /^\d+$/.test(part)),
      )
    : videoOf('facebook', null);
}

/**
 * The video a pasted link is to, from YouTube, Vimeo or Facebook, as copied from the address bar or a Share button.
 * Null for an empty link.
 */
export function parseVideoLink(text: string): VideoLink | null {
  const trimmed = text.trim();

  if (!trimmed) {
    return null;
  }

  let url: URL;

  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return {problem: 'notAVideo'};
  }

  const host = bareHost(url);

  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    return videoOf('youtube', youtubeIdOf(url, host));
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    return videoOf(
      'vimeo',
      url.pathname.split('/').find((part: string) => /^\d+$/.test(part)),
    );
  }

  if (host === 'fb.watch') {
    return {problem: 'facebookShortLink'};
  }

  if (host === 'facebook.com') {
    return facebookLinkOf(url);
  }

  return {problem: 'notAVideo'};
}

/** The video's own page, to show as its link when it is edited. */
export function videoPageUrl({provider, videoId}: VideoRef): string {
  return provider === 'youtube'
    ? `https://www.youtube.com/watch?v=${videoId}`
    : provider === 'vimeo'
      ? `https://vimeo.com/${videoId}`
      : `https://www.facebook.com/watch/?v=${videoId}`;
}

/**
 * The player to load once Play is pressed. YouTube's is from `youtube-nocookie.com`, and Vimeo's is asked not to
 * track the viewer.
 */
export function videoEmbedUrl(video: VideoRef): string {
  const {provider, videoId} = video;

  return provider === 'youtube'
    ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
    : provider === 'vimeo'
      ? `https://player.vimeo.com/video/${videoId}?autoplay=1&dnt=1`
      : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(videoPageUrl(video))}&autoplay=true&show_text=false`;
}

/**
 * The still a video shows before Play is pressed, or null for none. Only YouTube has one at an address built from the
 * id: Vimeo and Facebook give theirs only through their APIs. hqdefault is the size every YouTube video has.
 */
export function videoStillUrl({provider, videoId}: VideoRef): string | null {
  return provider === 'youtube' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
}
