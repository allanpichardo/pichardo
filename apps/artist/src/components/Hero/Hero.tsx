import type {ReactNode} from 'react';
import type {Media} from '../../payload-types';
import {publicMedia} from '../../content/media';
import {HeroVideo} from './HeroVideo';
import type {HeroVideoSource} from './HeroVideo';
import styles from './Hero.module.scss';

export interface HeroProps {
  title: string;
  date?: ReactNode;
  medium?: string | null;
  taxonomy?: readonly (string | null | undefined)[] | string | null;
  media?: number | Media | null;
}

function formatTaxonomy(taxonomy: HeroProps['taxonomy']): string | undefined {
  if (!taxonomy) return undefined;
  const raw = typeof taxonomy === 'string' ? [taxonomy] : taxonomy;
  const parts: string[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    const trimmed = item?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(trimmed);
  }

  return parts.length > 0 ? parts.join(', ') : undefined;
}

function getVideoSources(media: Media): HeroVideoSource[] {
  const sources: HeroVideoSource[] = [
    ...(media.video?.webm?.url
      ? [{src: media.video.webm.url, type: 'video/webm'}]
      : []),
    ...(media.video?.mp4?.url
      ? [{src: media.video.mp4.url, type: 'video/mp4'}]
      : []),
  ];
  if (sources.length === 0 && media.url) {
    sources.push({src: media.url, type: media.mimeType ?? undefined});
  }
  return sources;
}

export function Hero({title, date, medium, taxonomy, media}: HeroProps) {
  const hasDate =
    date !== null && date !== undefined && date !== false && date !== '';
  const mediumText = medium?.trim() || undefined;
  const taxonomyText = formatTaxonomy(taxonomy);
  const hasEyebrow = Boolean(hasDate || mediumText || taxonomyText);
  const resolvedMedia = publicMedia(media);

  return (
    <header className={`Hero ${styles.Hero}`}>
      {hasEyebrow && (
        <div className={styles.eyebrow}>
          {hasDate && <p className={styles.date}>{date}</p>}
          {mediumText && <p className={styles.medium}>{mediumText}</p>}
          {taxonomyText && <p className={styles.taxonomy}>{taxonomyText}</p>}
        </div>
      )}
      <h1 className={styles.title}>{title}</h1>
      {resolvedMedia?.url && (
        <div className={styles.media}>
          {resolvedMedia.mediaKind === 'video' ? (
            <HeroVideo
              className={styles.video}
              sources={getVideoSources(resolvedMedia)}
              poster={resolvedMedia.video?.poster?.url ?? undefined}
              alt={resolvedMedia.alt}
            />
          ) : (
            // Published images are served by the media pipeline with their own responsive renditions.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={styles.image}
              src={resolvedMedia.url}
              alt={resolvedMedia.alt}
              width={resolvedMedia.width ?? undefined}
              height={resolvedMedia.height ?? undefined}
              loading="eager"
              fetchPriority="high"
              data-aspect-ratio="16:9"
            />
          )}
        </div>
      )}
    </header>
  );
}
