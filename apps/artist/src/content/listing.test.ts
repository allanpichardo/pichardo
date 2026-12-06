import {describe, expect, it} from 'vitest';
import {
  buildContentList,
  contentListHref,
  filterContentList,
  formatEventDetails,
  formatPostDetails,
  formatWorkDetails,
  parseContentFilter,
} from './listing';
import type {EventType, PostTag, WorkCategory, WorkTag} from '../payload-types';

const dates = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function workCategory(id: number, name: string): WorkCategory {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

function workTag(id: number, name: string): WorkTag {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

function eventType(id: number, name: string): EventType {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

function postTag(id: number, name: string): PostTag {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

describe('detail formatters', () => {
  it('joins work medium, category, and tags while deduplicating case-insensitively', () => {
    expect(
      formatWorkDetails({
        medium: '  Code and light  ',
        category: workCategory(1, 'Installation'),
        tags: [
          42,
          workTag(2, 'installation'),
          workTag(3, 'WebGL'),
          workTag(4, '  '),
        ],
      }),
    ).toBe('Code and light, Installation, WebGL');
  });

  it('joins event type, venue, and city', () => {
    expect(
      formatEventDetails({
        type: eventType(1, 'Exhibition'),
        venue: 'Gallery One',
        address: {city: 'Los Angeles'},
      }),
    ).toBe('Exhibition, Gallery One, Los Angeles');
  });

  it('joins post tags and ignores unresolved IDs', () => {
    expect(
      formatPostDetails({
        tags: [10, postTag(1, 'Essays'), postTag(2, 'Generative')],
      }),
    ).toBe('Essays, Generative');
  });
});

describe('buildContentList & filterContentList', () => {
  const items = buildContentList({
    works: [
      {
        id: 1,
        title: 'Undated Study',
        slug: 'undated-study',
        medium: 'Ink',
        category: null,
        tags: [],
        year: null,
        createdAt: '2026-05-01T00:00:00.000Z',
      },
      {
        id: 2,
        title: 'Solar Field',
        slug: 'solar-field',
        medium: 'Light & Code',
        category: workCategory(1, 'Installation'),
        tags: [workTag(1, 'Shaders')],
        year: 2025,
        createdAt: '2025-06-01T00:00:00.000Z',
      },
    ],
    events: [
      {
        id: 1,
        title: 'Winter Show',
        slug: 'winter-show',
        type: eventType(1, 'Exhibition'),
        venue: 'Space',
        address: {city: 'New York'},
        timingMode: 'allDay',
        startsOn: '2026-11-01',
        startsAt: null,
        timezone: null,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 2,
        title: 'Artist Talk',
        slug: 'artist-talk',
        type: eventType(2, 'Talk'),
        venue: 'Studio',
        address: {city: 'Los Angeles'},
        timingMode: 'timed',
        startsOn: null,
        startsAt: '2025-01-01T03:00:00.000Z',
        timezone: 'America/Los_Angeles',
        createdAt: '2024-12-01T00:00:00.000Z',
      },
    ],
    posts: [
      {
        id: 1,
        title: 'Notes on Grain',
        slug: 'notes-on-grain',
        tags: [postTag(1, 'Shaders'), postTag(2, 'Essays')],
        publishedAt: '2025-09-15T12:00:00.000Z',
        createdAt: '2025-09-15T12:00:00.000Z',
      },
    ],
  });

  it('combines works, events, and posts sorted by year descending with undated items last', () => {
    expect(
      items.map((item) => ({
        id: item.id,
        kind: item.kind,
        href: item.href,
        year: item.year,
      })),
    ).toEqual([
      {
        id: 'events:1',
        kind: 'events',
        href: '/events/winter-show',
        year: 2026,
      },
      {
        id: 'writing:1',
        kind: 'writing',
        href: '/blog/notes-on-grain',
        year: 2025,
      },
      {id: 'work:2', kind: 'work', href: '/work/solar-field', year: 2025},
      {
        id: 'events:2',
        kind: 'events',
        href: '/events/artist-talk',
        year: 2024,
      },
      {id: 'work:1', kind: 'work', href: '/work/undated-study', year: null},
    ]);
  });

  it('filters items by All, Work, Events, and Writing', () => {
    expect(filterContentList(items, 'all')).toHaveLength(5);
    expect(filterContentList(items, 'work').map((i) => i.title)).toEqual([
      'Solar Field',
      'Undated Study',
    ]);
    expect(filterContentList(items, 'events').map((i) => i.title)).toEqual([
      'Winter Show',
      'Artist Talk',
    ]);
    expect(filterContentList(items, 'writing').map((i) => i.title)).toEqual([
      'Notes on Grain',
    ]);
  });

  it('parses filter query parameters and builds clean home filter URLs', () => {
    expect(parseContentFilter('work')).toBe('work');
    expect(parseContentFilter(' Events ')).toBe('events');
    expect(parseContentFilter('WRITING')).toBe('writing');
    expect(parseContentFilter(['writing', 'work'])).toBe('writing');
    expect(parseContentFilter('all')).toBe('all');
    expect(parseContentFilter('unknown')).toBe('all');
    expect(parseContentFilter(undefined)).toBe('all');
    expect(parseContentFilter(null)).toBe('all');

    expect(contentListHref('all')).toBe('/');
    expect(contentListHref('work')).toBe('/?filter=work');
    expect(contentListHref('events', '?utm=1')).toBe('/?utm=1&filter=events');
    expect(contentListHref('all', '?utm=1&filter=writing')).toBe('/?utm=1');
  });
});
