import {parseVideoLink, videoEmbedUrl, videoPageUrl, videoStillUrl} from '@/components/boards/videoLinks';

import {describe, expect, it} from 'vite-plus/test';

describe('parseVideoLink', () => {
  it('reads YouTube links, from the address bar or Share', () => {
    const video = {provider: 'youtube', videoId: 'dQw4w9WgXcQ'};

    expect(parseVideoLink('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toEqual(video);
    expect(parseVideoLink('youtu.be/dQw4w9WgXcQ?si=abc')).toEqual(video);
    expect(parseVideoLink('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toEqual(video);
    expect(parseVideoLink('https://www.youtube.com/embed/dQw4w9WgXcQ')).toEqual(video);
    expect(parseVideoLink('https://www.youtube.com/live/dQw4w9WgXcQ')).toEqual(video);
  });

  it('reads Vimeo links', () => {
    const video = {provider: 'vimeo', videoId: '76979871'};

    expect(parseVideoLink('https://vimeo.com/76979871')).toEqual(video);
    expect(parseVideoLink('https://vimeo.com/channels/staffpicks/76979871')).toEqual(video);
    expect(parseVideoLink('https://player.vimeo.com/video/76979871?h=abc')).toEqual(video);
  });

  it('reads Facebook links, and says which short links it cannot', () => {
    const video = {provider: 'facebook', videoId: '10153231379946729'};

    expect(parseVideoLink('https://www.facebook.com/watch/?v=10153231379946729')).toEqual(video);
    expect(parseVideoLink('https://www.facebook.com/somepage/videos/10153231379946729/')).toEqual(video);
    expect(parseVideoLink('https://www.facebook.com/somepage/videos/a-title/10153231379946729')).toEqual(video);
    expect(parseVideoLink('https://www.facebook.com/reel/10153231379946729')).toEqual(video);
    expect(parseVideoLink('https://fb.watch/abcDEF123/')).toEqual({problem: 'facebookShortLink'});
    expect(parseVideoLink('https://www.facebook.com/share/v/1AbCdEf/')).toEqual({problem: 'facebookShortLink'});
  });

  it('refuses anything else, and ids that could change an address', () => {
    expect(parseVideoLink('')).toBeNull();
    expect(parseVideoLink('https://example.com/watch?v=dQw4w9WgXcQ')).toEqual({problem: 'notAVideo'});
    expect(parseVideoLink('https://www.youtube.com/watch?v=../../x')).toEqual({problem: 'notAVideo'});
    expect(parseVideoLink('https://www.youtube.com/@channel')).toEqual({problem: 'notAVideo'});
    expect(parseVideoLink('not a link at all')).toEqual({problem: 'notAVideo'});
  });

  it('builds the page and the player for each provider', () => {
    expect(videoPageUrl({provider: 'vimeo', videoId: '76979871'})).toBe('https://vimeo.com/76979871');
    expect(videoEmbedUrl({provider: 'youtube', videoId: 'dQw4w9WgXcQ'})).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
    );
    expect(videoEmbedUrl({provider: 'facebook', videoId: '1'})).toBe(
      'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Fwatch%2F%3Fv%3D1&autoplay=true&show_text=false',
    );
  });
});

describe('videoStillUrl', () => {
  it('gives YouTube videos their still, and the others none', () => {
    expect(videoStillUrl({provider: 'youtube', videoId: 'dQw4w9WgXcQ'})).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );
    expect(videoStillUrl({provider: 'vimeo', videoId: '76979871'})).toBeNull();
    expect(videoStillUrl({provider: 'facebook', videoId: '1'})).toBeNull();
  });
});
