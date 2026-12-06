import {describe, expect, it} from 'vitest';
import {formatWorkDetails, sortWorksByYear} from './works';
import type {WorkCategory, WorkTag} from '../payload-types';

const dates = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function category(id: number, name: string): WorkCategory {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

function tag(id: number, name: string): WorkTag {
  return {id, name, slug: name.toLowerCase(), ...dates};
}

describe('sortWorksByYear', () => {
  it('orders works by year descending with undated works last', () => {
    const works = [
      {id: 1, year: null, createdAt: '2026-03-01T00:00:00.000Z'},
      {id: 2, year: 2023, createdAt: '2026-01-01T00:00:00.000Z'},
      {id: 3, year: 2025, createdAt: '2025-01-01T00:00:00.000Z'},
      {id: 4, year: undefined, createdAt: '2026-04-01T00:00:00.000Z'},
      {id: 5, year: 2025, createdAt: '2026-02-01T00:00:00.000Z'},
    ];

    const sorted = sortWorksByYear(works);

    expect(sorted.map((item) => item.id)).toEqual([5, 3, 2, 4, 1]);
    expect(works.map((item) => item.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it('breaks identical year and timestamp ties by id descending', () => {
    const works = [
      {id: 2, year: 2025, createdAt: '2026-01-01T00:00:00.000Z'},
      {id: 9, year: 2025, createdAt: '2026-01-01T00:00:00.000Z'},
      {id: 5, year: 2025, createdAt: '2026-01-01T00:00:00.000Z'},
    ];

    expect(sortWorksByYear(works).map((item) => item.id)).toEqual([9, 5, 2]);
  });
});

describe('formatWorkDetails', () => {
  it('joins medium, category, and tags in order with commas', () => {
    expect(
      formatWorkDetails({
        medium: 'Code and light',
        category: category(1, 'Installation'),
        tags: [tag(1, 'WebGL'), tag(2, 'Generative')],
      }),
    ).toBe('Code and light, Installation, WebGL, Generative');
  });

  it('trims values, skips unresolved IDs, and deduplicates case-insensitively', () => {
    expect(
      formatWorkDetails({
        medium: '  Sound  ',
        category: category(1, 'sound'),
        tags: [42, tag(2, 'Audio'), tag(3, '  audio  '), tag(4, '   ')],
      }),
    ).toBe('Sound, Audio');
  });

  it('returns an empty string when no details are present', () => {
    expect(formatWorkDetails({medium: null, category: null, tags: []})).toBe(
      '',
    );
  });
});
