import Link from 'next/link';
import {contentPath} from '../../content/urls';
import {formatWorkDetails, type WorkListItem} from '../../content/works';
import styles from './WorkList.module.scss';

export function WorkList({works}: {works: readonly WorkListItem[]}) {
  return (
    <section className={`WorkList ${styles.WorkList}`} aria-label="Projects">
      {works.length ? (
        <ul className={styles.list}>
          {works.map((work) => {
            const details = formatWorkDetails(work);
            return (
              <li key={work.id} className={styles.item}>
                <Link
                  href={contentPath('works', work.slug)}
                  className={styles.row}
                >
                  <span className={styles.title}>{work.title}</span>
                  {details ? (
                    <span className={styles.details} title={details}>
                      {details}
                    </span>
                  ) : null}
                  {work.year != null ? (
                    <time dateTime={String(work.year)} className={styles.year}>
                      {work.year}
                    </time>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.empty}>No projects yet.</p>
      )}
    </section>
  );
}
