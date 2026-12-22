import {useCallback} from 'react';

interface BlobImageProps {
  file: Blob;
  alt: string;
  className?: string;
}

/**
 * A picture from a file in the page, such as a photo read through the Storage rules. Its address is made as the
 * image appears and let go as it goes, so the file is not held for longer than it is shown.
 */
export function BlobImage({file, alt, className}: BlobImageProps) {
  const show = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) {
        return;
      }

      const url = URL.createObjectURL(file);

      image.src = url;

      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return <img ref={show} alt={alt} className={className} draggable={false} />;
}
