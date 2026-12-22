import type {VideoRef} from './videoLinks';

import {useState} from 'react';
import {videoStillUrl} from './videoLinks';
import classes from './Board.module.scss';

/**
 * A video's still image, behind its Play button, where the provider has one. If it can't be loaded, the dark
 * background shows instead. The image says nothing the item's label doesn't, so it has no alt text.
 */
export function VideoStill({video}: {video: VideoRef}) {
  const [hasFailed, setHasFailed] = useState(false);
  const url = videoStillUrl(video);

  if (!url || hasFailed) {
    return null;
  }

  return (
    <img
      className={classes.still}
      src={url}
      alt=""
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setHasFailed(true)}
    />
  );
}
