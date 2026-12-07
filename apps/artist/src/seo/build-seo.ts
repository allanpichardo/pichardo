import type {Metadata} from 'next';
import type {Event, Info, Page, Post, Work} from '../payload-types';
import {publicImage} from '../content/media';
import {contentPath} from '../content/urls';
import {isSchemaSubtype} from './schema-types';

export type ContentEntry =
  | {kind: 'works'; doc: Work}
  | {kind: 'events'; doc: Event}
  | {kind: 'posts'; doc: Post}
  | {kind: 'pages'; doc: Page};
export type SEOEntry =
  | ContentEntry
  | {kind: 'home'; items?: readonly {title: string; href: string}[]};
type JSONValue =
  | string
  | number
  | boolean
  | null
  | JSONValue[]
  | {[key: string]: JSONValue | undefined};
export type GraphNode = {'@id': string; '@type': string | string[]} & {
  [key: string]: JSONValue | undefined;
};

const ONLINE_VENUE_PATTERN =
  /\b(livestream|online|instagram live|youtube|twitch|zoom|virtual)\b/i;

function singleOrList<T extends JSONValue>(items: T[]): T | T[] | undefined {
  if (!items.length) return undefined;
  return items.length === 1 ? items[0] : items;
}

function cleanStrings(
  values: readonly (string | null | undefined)[] | null | undefined,
): string[] {
  return (values ?? [])
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
}

function buildHomeLocation(
  homeLocation: Info['homeLocation'],
): JSONValue | undefined {
  const city = homeLocation?.city?.trim() || undefined;
  const region = homeLocation?.region?.trim() || undefined;
  const country = homeLocation?.country?.trim() || undefined;
  if (!city && !region && !country) return undefined;
  return {
    '@type': 'Place',
    name: [city, region, country].filter(Boolean).join(', '),
    address: {
      '@type': 'PostalAddress',
      addressLocality: city,
      addressRegion: region,
      addressCountry: country,
    },
  };
}

function buildOrganizations(
  type: 'CollegeOrUniversity' | 'Organization',
  items: readonly {name: string; url?: string | null}[] | null | undefined,
): JSONValue | undefined {
  const nodes = (items ?? []).flatMap((item) => {
    const name = item.name?.trim();
    if (!name) return [];
    const url = item.url?.trim() || undefined;
    return [{'@type': type, name, url}];
  });
  return singleOrList(nodes);
}

export function resolveEventAttendanceMode(
  event: Pick<Event, 'attendanceMode' | 'venue' | 'address'>,
): 'inPerson' | 'online' | 'mixed' | undefined {
  if (event.attendanceMode) return event.attendanceMode;
  const hasAddress = Object.values(event.address ?? {}).some((value) =>
    Boolean(value?.trim()),
  );
  const venue = event.venue?.trim();
  if (!hasAddress && venue && ONLINE_VENUE_PATTERN.test(venue)) {
    return 'online';
  }
  return venue || hasAddress ? 'inPerson' : undefined;
}

export function serializeGraph(graph: ReturnType<typeof buildSEO>['graph']) {
  return JSON.stringify(graph).replace(/</g, '\\u003c');
}

export function buildSEO({
  info,
  entry,
  origin,
}: {
  info: Info;
  entry: SEOEntry;
  origin: string;
}) {
  const name = info.displayName?.trim() || 'Allan Pichardo';
  const siteName = info.siteTitle?.trim() || name;
  const doc = 'doc' in entry ? entry.doc : undefined;
  const path = 'doc' in entry ? contentPath(entry.kind, entry.doc.slug) : '/';
  const url = new URL(path, origin).href;
  const baseTitle = doc?.seo?.title?.trim() || doc?.title || siteName;
  const title =
    entry.kind === 'home' ? baseTitle : `${baseTitle} | ${siteName}`;
  const description =
    doc?.seo?.description?.trim() ||
    doc?.summary?.trim() ||
    info.description?.trim() ||
    'Artist and creative technologist.';
  const image =
    publicImage(doc?.seo?.socialImage) ||
    publicImage(doc?.coverImage) ||
    publicImage(info.socialImage);
  const imageURL = image?.url ? new URL(image.url, origin).href : undefined;
  const favicon = publicImage(info.favicon);
  const personId = 'https://allanpichardo.com/#person';
  const websiteId = new URL('/#website', origin).href;
  const pageId = `${url}#webpage`;
  const entityId = `${url}#entity`;
  const metadata: Metadata = {
    metadataBase: new URL(origin),
    title,
    description,
    alternates: {canonical: url},
    icons: favicon?.url
      ? {
          icon: [
            {
              url: new URL(favicon.url, origin).href,
              type: favicon.mimeType || undefined,
            },
          ],
        }
      : undefined,
    openGraph: {
      title,
      description,
      url,
      siteName,
      type: entry.kind === 'posts' ? 'article' : 'website',
      images: imageURL
        ? [
            {
              url: imageURL,
              alt: image?.alt,
              width: image?.width ?? undefined,
              height: image?.height ?? undefined,
            },
          ]
        : [],
      ...(entry.kind === 'posts'
        ? {
            publishedTime: entry.doc.publishedAt,
            modifiedTime: entry.doc.updatedAt,
            authors: [name],
          }
        : {}),
    },
    twitter: {
      card: imageURL ? 'summary_large_image' : 'summary',
      title,
      description,
      images: imageURL ? [imageURL] : [],
    },
  };
  const alternateName = singleOrList(
    cleanStrings(info.alternateNames?.map((item) => item.name)),
  );
  const jobTitle = singleOrList(
    cleanStrings(info.jobTitles?.map((item) => item.title)),
  );
  const homeLocation = buildHomeLocation(info.homeLocation);
  const alumniOf = buildOrganizations('CollegeOrUniversity', info.alumniOf);
  const memberOf = buildOrganizations('Organization', info.memberOf);
  const knowsAbout = cleanStrings(info.knowsAbout?.map((item) => item.topic));
  const sameAs = cleanStrings(
    info.socialProfiles?.map((profile) => profile.url),
  );
  const graph: GraphNode[] = [
    {
      '@type': 'Person',
      '@id': personId,
      name,
      alternateName,
      url: new URL('/', origin).href,
      description: info.description || undefined,
      jobTitle,
      homeLocation,
      alumniOf,
      memberOf,
      knowsAbout: knowsAbout.length ? knowsAbout : undefined,
      sameAs: sameAs.length ? sameAs : undefined,
      image: publicImage(info.socialImage)?.url
        ? new URL(publicImage(info.socialImage)?.url || '', origin).href
        : undefined,
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: new URL('/', origin).href,
      name: siteName,
      publisher: {'@id': personId},
      about: {'@id': personId},
    },
    {
      '@type': entry.kind === 'pages' ? entry.doc.schemaType : 'WebPage',
      '@id': pageId,
      url,
      name: baseTitle,
      description,
      isPartOf: {'@id': websiteId},
      ...(entry.kind === 'home' ||
      (entry.kind === 'pages' &&
        (entry.doc.schemaType === 'AboutPage' ||
          entry.doc.schemaType === 'ProfilePage'))
        ? {mainEntity: {'@id': personId}}
        : 'doc' in entry && entry.kind !== 'pages'
          ? {mainEntity: {'@id': entityId}}
          : {}),
      ...(imageURL
        ? {primaryImageOfPage: {'@type': 'ImageObject', contentUrl: imageURL}}
        : {}),
    },
  ];
  if (entry.kind === 'works' || entry.kind === 'posts') {
    const tags = entry.doc.tags?.flatMap((tag) =>
      typeof tag === 'object' ? [tag.name] : [],
    );
    graph.push({
      '@id': entityId,
      '@type':
        entry.kind === 'works'
          ? [...new Set(entry.doc.schemaTypes)]
          : 'Article',
      name: entry.doc.title,
      description,
      url,
      mainEntityOfPage: {'@id': pageId},
      image: imageURL,
      keywords: tags?.length ? tags : undefined,
      ...(entry.kind === 'posts'
        ? {
            headline: entry.doc.title,
            author: {'@id': personId},
            publisher: {'@id': personId},
            datePublished: entry.doc.publishedAt,
            dateModified: entry.doc.updatedAt,
          }
        : {
            creator: {'@id': personId},
            dateCreated: entry.doc.year ? String(entry.doc.year) : undefined,
            genre:
              typeof entry.doc.category === 'object'
                ? entry.doc.category?.name
                : undefined,
            ...(entry.doc.schemaTypes.some((type) =>
              isSchemaSubtype(type, 'VisualArtwork'),
            )
              ? {
                  artMedium: entry.doc.medium || undefined,
                  size: entry.doc.dimensions || undefined,
                }
              : {}),
          }),
    });
  }
  if (entry.kind === 'events') {
    const event = entry.doc;
    const address = event.address;
    const hasAddress = Boolean(
      address && Object.values(address).some((value) => Boolean(value?.trim())),
    );
    const placeNode: JSONValue | undefined =
      event.venue?.trim() || hasAddress
        ? {
            '@type': 'Place',
            name: event.venue?.trim() || undefined,
            address: hasAddress
              ? {
                  '@type': 'PostalAddress',
                  streetAddress: address?.street?.trim() || undefined,
                  addressLocality: address?.city?.trim() || undefined,
                  addressRegion: address?.region?.trim() || undefined,
                  postalCode: address?.postalCode?.trim() || undefined,
                  addressCountry: address?.country?.trim() || undefined,
                }
              : undefined,
          }
        : undefined;
    const virtualNode: JSONValue = {
      '@type': 'VirtualLocation',
      name: event.venue?.trim() || undefined,
      url: event.eventURL?.trim() || url,
    };
    const attendanceMode = resolveEventAttendanceMode(event);
    const eventAttendanceMode =
      attendanceMode === 'online'
        ? 'https://schema.org/OnlineEventAttendanceMode'
        : attendanceMode === 'mixed'
          ? 'https://schema.org/MixedEventAttendanceMode'
          : attendanceMode === 'inPerson'
            ? 'https://schema.org/OfflineEventAttendanceMode'
            : undefined;
    const location: JSONValue | undefined =
      attendanceMode === 'online'
        ? virtualNode
        : attendanceMode === 'mixed'
          ? placeNode
            ? [placeNode, virtualNode]
            : virtualNode
          : placeNode;
    const role = event.personRole ?? 'performer';
    graph.push({
      '@id': entityId,
      '@type': 'Event',
      name: event.title,
      description,
      url,
      image: imageURL,
      mainEntityOfPage: {'@id': pageId},
      startDate:
        event.timingMode === 'allDay' ? event.startsOn : event.startsAt,
      endDate:
        event.timingMode === 'allDay'
          ? event.endsOn || undefined
          : event.endsAt || undefined,
      sameAs: event.eventURL || undefined,
      eventAttendanceMode,
      location,
      ...(role === 'performer' || role === 'both'
        ? {performer: {'@id': personId}}
        : {}),
      ...(role === 'organizer' || role === 'both'
        ? {organizer: {'@id': personId}}
        : {}),
    });
  }
  if (entry.kind === 'home' && entry.items?.length) {
    const listId = `${url}#items`;
    graph.push({
      '@id': listId,
      '@type': 'ItemList',
      itemListElement: entry.items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.title,
        url: new URL(item.href, origin).href,
      })),
    });
  }
  return {metadata, graph: {'@context': 'https://schema.org', '@graph': graph}};
}
