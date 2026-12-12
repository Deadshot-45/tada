import { useState } from 'react';
import { TicketIconLoader } from './TicketLoader';

interface ImageWithTicketLoaderProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function ImageWithTicketLoader({
  src,
  alt,
  className = '',
  loading = 'lazy',
}: ImageWithTicketLoaderProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return null;
  }

  return (
    <>
      {!loaded && <TicketIconLoader className="absolute inset-0 h-full w-full" />}
      <img
        src={src}
        alt={alt}
        loading={loading}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </>
  );
}
