'use client';

import {useEffect, useRef} from 'react';

export interface HeroVideoSource {
  src: string;
  type?: string;
}

export function HeroVideo({
  className,
  sources,
  poster,
  alt,
}: {
  className?: string;
  sources: readonly HeroVideoSource[];
  poster?: string;
  alt: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPlayback = () => {
      if (reducedMotion.matches) {
        video.pause();
      } else {
        void video.play().catch(() => {});
      }
    };

    syncPlayback();
    reducedMotion.addEventListener('change', syncPlayback);
    return () => {
      reducedMotion.removeEventListener('change', syncPlayback);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      className={className}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      poster={poster}
      aria-label={alt}
      data-aspect-ratio="16:9"
    >
      {sources.map(({src, type}) => (
        <source key={src} src={src} type={type} />
      ))}
    </video>
  );
}
