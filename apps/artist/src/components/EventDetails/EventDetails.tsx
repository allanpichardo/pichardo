import type {Event} from '../../payload-types';
import {FormattedText} from '../FormattedText/FormattedText';
import styles from './EventDetails.module.scss';

export function EventDetails({event}: {event: Event}) {
  const address = Object.values(event.address ?? {})
    .filter(Boolean)
    .join(', ');
  if (!event.venue && !address && !event.description && !event.eventURL) {
    return null;
  }
  return (
    <div className={`EventDetails ${styles.EventDetails}`}>
      {event.venue && <p>{event.venue}</p>}
      {address && <address>{address}</address>}
      <FormattedText data={event.description} />
      {event.eventURL && (
        <p>
          <a href={event.eventURL}>Event website</a>
        </p>
      )}
    </div>
  );
}
