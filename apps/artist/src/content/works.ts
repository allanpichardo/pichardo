import type {Work} from '../payload-types';

export type WorkListItem = Pick<
  Work,
  | 'id'
  | 'title'
  | 'slug'
  | 'medium'
  | 'category'
  | 'tags'
  | 'year'
  | 'createdAt'
>;

export function sortWorksByYear<
  T extends Pick<Work, 'year' | 'createdAt' | 'id'>,
>(works: readonly T[]): T[] {
  return [...works].sort((a, b) => {
    const aYear = typeof a.year === 'number' ? a.year : null;
    const bYear = typeof b.year === 'number' ? b.year : null;

    if (aYear !== null && bYear !== null && aYear !== bYear) {
      return bYear - aYear;
    }
    if ((aYear !== null) !== (bYear !== null)) {
      return aYear !== null ? -1 : 1;
    }

    const createdDiff =
      Date.parse(b.createdAt ?? '') - Date.parse(a.createdAt ?? '');
    if (Number.isFinite(createdDiff) && createdDiff !== 0) {
      return createdDiff;
    }

    return b.id - a.id;
  });
}

export function formatWorkDetails(
  work: Pick<Work, 'medium' | 'category' | 'tags'>,
): string {
  const parts: string[] = [];
  const seen = new Set<string>();

  const push = (value: string | null | undefined) => {
    const trimmed = value?.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    parts.push(trimmed);
  };

  push(work.medium);

  if (typeof work.category === 'object' && work.category) {
    push(work.category.name);
  }

  for (const tag of work.tags ?? []) {
    if (typeof tag === 'object' && tag) {
      push(tag.name);
    }
  }

  return parts.join(', ');
}
