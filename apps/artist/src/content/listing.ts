import type {Event, Post, Work} from '../payload-types';
import {contentPath} from './urls';

export type ContentCategory = 'work' | 'events' | 'writing';
export type ContentFilter = 'all' | ContentCategory;

export const contentFilterParam = 'filter';

export function parseContentFilter(
  value: string | readonly string[] | null | undefined,
): ContentFilter {
  const raw = typeof value === 'string' ? value : value?.[0];
  const normalized = raw?.trim().toLowerCase();
  if (
    normalized === 'work' ||
    normalized === 'events' ||
    normalized === 'writing'
  ) {
    return normalized;
  }
  return 'all';
}

export function contentListHref(
  filter: ContentFilter,
  currentSearch?: string,
): string {
  const params = new URLSearchParams(currentSearch);
  if (filter === 'all') {
    params.delete(contentFilterParam);
  } else {
    params.set(contentFilterParam, filter);
  }
  const query = params.toString();
  return query ? `/?${query}` : '/';
}

export interface ContentListItem {
  id: string;
  kind: ContentCategory;
  title: string;
  href: string;
  details: string;
  year: number | null;
}

interface SortableContentListItem extends ContentListItem {
  sortTimestamp: number;
  numericId: number;
}

function joinUnique(values: readonly (string | null | undefined)[]): string {
  const parts: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const trimmed = value?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(trimmed);
  }

  return parts.join(', ');
}

function parseTimestamp(value: string | null | undefined): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function extractYearFromDateString(
  value: string | null | undefined,
  timeZone = 'UTC',
): number | null {
  if (!value) return null;
  const dateOnlyMatch = /^(\d{4})-\d{2}-\d{2}$/.exec(value.trim());
  if (dateOnlyMatch) {
    return Number(dateOnlyMatch[1]);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return null;

  try {
    const formatted = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      timeZone,
    }).format(new Date(parsed));
    const year = Number(formatted);
    return Number.isInteger(year) ? year : null;
  } catch {
    return new Date(parsed).getUTCFullYear();
  }
}

export function formatWorkDetails(
  work: Pick<Work, 'medium' | 'category' | 'tags'>,
): string {
  return joinUnique([
    work.medium,
    typeof work.category === 'object' && work.category
      ? work.category.name
      : null,
    ...(work.tags ?? []).map((tag) =>
      typeof tag === 'object' && tag ? tag.name : null,
    ),
  ]);
}

export function formatEventDetails(
  event: Pick<Event, 'type' | 'venue' | 'address'>,
): string {
  return joinUnique([
    typeof event.type === 'object' && event.type ? event.type.name : null,
    event.venue,
    event.address?.city,
  ]);
}

export function formatPostDetails(post: Pick<Post, 'tags'>): string {
  return joinUnique(
    (post.tags ?? []).map((tag) =>
      typeof tag === 'object' && tag ? tag.name : null,
    ),
  );
}

function eventStartValue(
  event: Pick<Event, 'timingMode' | 'startsOn' | 'startsAt'>,
): string | null | undefined {
  return event.timingMode === 'allDay' ? event.startsOn : event.startsAt;
}

export function buildContentList({
  works = [],
  events = [],
  posts = [],
}: {
  works?: readonly Pick<
    Work,
    | 'id'
    | 'title'
    | 'slug'
    | 'medium'
    | 'category'
    | 'tags'
    | 'year'
    | 'createdAt'
  >[];
  events?: readonly Pick<
    Event,
    | 'id'
    | 'title'
    | 'slug'
    | 'type'
    | 'venue'
    | 'address'
    | 'timingMode'
    | 'startsOn'
    | 'startsAt'
    | 'timezone'
    | 'createdAt'
  >[];
  posts?: readonly Pick<
    Post,
    'id' | 'title' | 'slug' | 'tags' | 'publishedAt' | 'createdAt'
  >[];
}): ContentListItem[] {
  const sortable: SortableContentListItem[] = [
    ...works.map((work): SortableContentListItem => ({
      id: `work:${work.id}`,
      kind: 'work',
      title: work.title,
      href: contentPath('works', work.slug),
      details: formatWorkDetails(work),
      year: typeof work.year === 'number' ? work.year : null,
      sortTimestamp: parseTimestamp(work.createdAt),
      numericId: work.id,
    })),
    ...events.map((event): SortableContentListItem => {
      const start = eventStartValue(event);
      const startTimeZone =
        event.timingMode === 'allDay'
          ? 'UTC'
          : event.timezone || 'America/Los_Angeles';
      const startTimestamp =
        event.timingMode === 'allDay' && start
          ? parseTimestamp(`${start}T00:00:00Z`)
          : parseTimestamp(start);
      return {
        id: `events:${event.id}`,
        kind: 'events',
        title: event.title,
        href: contentPath('events', event.slug),
        details: formatEventDetails(event),
        year: extractYearFromDateString(start, startTimeZone),
        sortTimestamp: Number.isFinite(startTimestamp)
          ? startTimestamp
          : parseTimestamp(event.createdAt),
        numericId: event.id,
      };
    }),
    ...posts.map((post): SortableContentListItem => {
      const publishedTimestamp = parseTimestamp(post.publishedAt);
      return {
        id: `writing:${post.id}`,
        kind: 'writing',
        title: post.title,
        href: contentPath('posts', post.slug),
        details: formatPostDetails(post),
        year: extractYearFromDateString(post.publishedAt, 'UTC'),
        sortTimestamp: Number.isFinite(publishedTimestamp)
          ? publishedTimestamp
          : parseTimestamp(post.createdAt),
        numericId: post.id,
      };
    }),
  ];

  sortable.sort((a, b) => {
    if (a.year !== null && b.year !== null && a.year !== b.year) {
      return b.year - a.year;
    }
    if ((a.year !== null) !== (b.year !== null)) {
      return a.year !== null ? -1 : 1;
    }

    const timestampDiff = b.sortTimestamp - a.sortTimestamp;
    if (Number.isFinite(timestampDiff) && timestampDiff !== 0) {
      return timestampDiff;
    }

    if (b.numericId !== a.numericId) {
      return b.numericId - a.numericId;
    }

    return a.id.localeCompare(b.id);
  });

  return sortable.map(({id, kind, title, href, details, year}) => ({
    id,
    kind,
    title,
    href,
    details,
    year,
  }));
}

export function filterContentList(
  items: readonly ContentListItem[],
  filter: ContentFilter,
): ContentListItem[] {
  if (filter === 'all') return [...items];
  return items.filter((item) => item.kind === filter);
}
