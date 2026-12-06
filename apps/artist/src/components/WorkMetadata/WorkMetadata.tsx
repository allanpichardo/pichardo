import type {Work} from '../../payload-types';
import styles from './WorkMetadata.module.scss';

export function WorkMetadata({work}: {work: Pick<Work, 'dimensions'>}) {
  if (!work.dimensions) return null;
  return (
    <div className={`WorkMetadata ${styles.WorkMetadata}`}>
      <dl>
        <dt>Dimensions</dt>
        <dd>{work.dimensions}</dd>
      </dl>
    </div>
  );
}
