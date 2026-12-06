'use client';

import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useState} from 'react';
import {
  contentFilterParam,
  contentListHref,
  filterContentList,
  parseContentFilter,
  type ContentFilter,
  type ContentListItem,
} from '../../content/listing';
import styles from './ContentList.module.scss';

const filterOptions: readonly {value: ContentFilter; label: string}[] = [
  {value: 'all', label: 'All'},
  {value: 'work', label: 'Work'},
  {value: 'events', label: 'Events'},
  {value: 'writing', label: 'Writing'},
];

const emptyMessages: Record<ContentFilter, string> = {
  all: 'No entries yet.',
  work: 'No work yet.',
  events: 'No events yet.',
  writing: 'No writing yet.',
};

export function ContentList({
  items,
  initialFilter = 'all',
}: {
  items: readonly ContentListItem[];
  initialFilter?: ContentFilter;
}) {
  const searchParams = useSearchParams();
  const [fallbackFilter, setFallbackFilter] =
    useState<ContentFilter>(initialFilter);
  const filter = searchParams
    ? parseContentFilter(searchParams.get(contentFilterParam))
    : fallbackFilter;
  const visibleItems = filterContentList(items, filter);

  function selectFilter(nextFilter: ContentFilter) {
    setFallbackFilter(nextFilter);
    if (typeof window !== 'undefined') {
      const nextUrl = `${contentListHref(nextFilter, window.location.search)}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }

  return (
    <section
      className={`ContentList ${styles.ContentList}`}
      aria-label="Projects"
    >
      <div className={styles.filters} role="group" aria-label="Filter projects">
        {filterOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.filterButton}
            aria-pressed={filter === option.value}
            onClick={() => selectFilter(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {visibleItems.length ? (
        <ul className={styles.list}>
          {visibleItems.map((item) => (
            <li key={item.id} className={styles.item}>
              <Link href={item.href} className={styles.row}>
                <span className={styles.title}>{item.title}</span>
                {item.details ? (
                  <span className={styles.details} title={item.details}>
                    {item.details}
                  </span>
                ) : null}
                {item.year != null ? (
                  <time dateTime={String(item.year)} className={styles.year}>
                    {item.year}
                  </time>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{emptyMessages[filter]}</p>
      )}
    </section>
  );
}
