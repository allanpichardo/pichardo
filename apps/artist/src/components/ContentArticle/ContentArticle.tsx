import type {ReactNode} from 'react';
import type {Event} from '../../payload-types';
import type {ContentEntry} from '../../seo/build-seo';
import {Hero} from '../Hero/Hero';
import type {HeroProps} from '../Hero/Hero';
import {ContentBlocks} from '../ContentBlocks/ContentBlocks';
import {EventDetails} from '../EventDetails/EventDetails';
import {WorkMetadata} from '../WorkMetadata/WorkMetadata';
import styles from './ContentArticle.module.scss';

function formatEventDate(event: Event): ReactNode {
  const allDay = event.timingMode === 'allDay';
  const start = allDay ? event.startsOn : event.startsAt;
  const end = allDay ? event.endsOn : event.endsAt;
  if (!start) return undefined;

  const format = (value: string) =>
    new Intl.DateTimeFormat('en-US', {
      dateStyle: 'long',
      ...(allDay
        ? {timeZone: 'UTC'}
        : {
            timeStyle: 'short',
            timeZone: event.timezone || 'America/Los_Angeles',
          }),
    }).format(new Date(allDay ? `${value}T00:00:00Z` : value));

  return (
    <>
      <time dateTime={start}>{format(start)}</time>
      {end && end !== start && (
        <>
          {' '}
          to <time dateTime={end}>{format(end)}</time>
        </>
      )}
      {!allDay && event.timezone && ` (${event.timezone})`}
    </>
  );
}

function formatPostDate(publishedAt: string): ReactNode {
  return (
    <time dateTime={publishedAt}>
      {new Intl.DateTimeFormat('en-US', {
        dateStyle: 'long',
        timeZone: 'UTC',
      }).format(new Date(publishedAt))}
    </time>
  );
}

function heroPropsForEntry(entry: ContentEntry): HeroProps {
  switch (entry.kind) {
    case 'works': {
      const work = entry.doc;
      return {
        title: work.title,
        date:
          work.year != null ? (
            <time dateTime={String(work.year)}>{work.year}</time>
          ) : undefined,
        medium: work.medium,
        taxonomy: [
          typeof work.category === 'object' && work.category
            ? work.category.name
            : null,
          ...(work.tags ?? []).map((tag) =>
            typeof tag === 'object' && tag ? tag.name : null,
          ),
        ],
        media: work.heroMedia,
      };
    }
    case 'events': {
      const event = entry.doc;
      return {
        title: event.title,
        date: formatEventDate(event),
        taxonomy:
          typeof event.type === 'object' && event.type
            ? event.type.name
            : undefined,
        media: event.heroMedia,
      };
    }
    case 'posts': {
      const post = entry.doc;
      return {
        title: post.title,
        date: post.publishedAt ? formatPostDate(post.publishedAt) : undefined,
        taxonomy: (post.tags ?? []).map((tag) =>
          typeof tag === 'object' && tag ? tag.name : null,
        ),
        media: post.heroMedia,
      };
    }
    case 'pages': {
      const page = entry.doc;
      return {
        title: page.title,
        media: page.heroMedia,
      };
    }
  }
}

export function ContentArticle({entry}: {entry: ContentEntry}) {
  const doc = entry.doc;
  return (
    <article className={`ContentArticle ${styles.ContentArticle}`}>
      <Hero {...heroPropsForEntry(entry)} />
      {doc.summary && <p className={styles.summary}>{doc.summary}</p>}
      {entry.kind === 'events' ? (
        <EventDetails event={entry.doc} />
      ) : (
        <>
          {entry.kind === 'works' && <WorkMetadata work={entry.doc} />}
          <ContentBlocks blocks={entry.doc.content} />
        </>
      )}
    </article>
  );
}
