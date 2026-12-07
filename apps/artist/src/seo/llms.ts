import type {Event, Info, Page, Post, Work} from '../payload-types';
import {publicMedia} from '../content/media';
import {contentPath} from '../content/urls';
import {resolveEventAttendanceMode} from './build-seo';
import {lexicalToMarkdown} from './lexical-markdown';

export interface LlmsInput {
  info: Info;
  pages: readonly Page[];
  works: readonly Work[];
  events: readonly Event[];
  posts: readonly Post[];
  origin: string;
}

type ContentBlock = NonNullable<Work['content']>[number];

function absUrl(path: string, origin: string): string {
  return new URL(path, origin).href;
}

function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function firstSentence(value: string | null | undefined): string {
  const normalized = cleanText(value);
  if (!normalized) return '';
  if (normalized.length <= 240) return normalized;
  const match = /^(.{40,240}?[.!?])(?:\s|$)/.exec(normalized);
  return match?.[1] ?? `${normalized.slice(0, 237).trimEnd()}...`;
}

function parseTime(value: string | null | undefined): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function formatDate(iso: string | null | undefined, timeZone = 'UTC'): string {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return iso.trim();
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  try {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone,
    }).format(new Date(parsed));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatEventDateRange(event: Event): string {
  if (event.timingMode === 'allDay') {
    if (!event.startsOn) return '';
    return event.endsOn && event.endsOn !== event.startsOn
      ? `${event.startsOn} to ${event.endsOn}`
      : event.startsOn;
  }
  if (!event.startsAt) return '';
  const tz = event.timezone || 'America/Los_Angeles';
  const start = formatDate(event.startsAt, tz);
  if (!event.endsAt) return start;
  const end = formatDate(event.endsAt, tz);
  return end && end !== start ? `${start} to ${end}` : start;
}

function formatAddress(address: Event['address']): string {
  if (!address) return '';
  return [
    address.street,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');
}

function formatEventLocation(event: Event): string {
  const mode = resolveEventAttendanceMode(event);
  const venue = event.venue?.trim();
  const address = formatAddress(event.address);
  if (mode === 'online') {
    return venue ? `Online (${venue})` : 'Online';
  }
  const physical = [venue, address].filter(Boolean).join(', ');
  if (mode === 'mixed') {
    return physical ? `Hybrid — ${physical}` : 'Hybrid';
  }
  return physical;
}

function sortPages(pages: readonly Page[]): Page[] {
  return [...pages].sort((a, b) => {
    const aAbout = a.slug === 'about' || a.schemaType === 'AboutPage' ? 0 : 1;
    const bAbout = b.slug === 'about' || b.schemaType === 'AboutPage' ? 0 : 1;
    if (aAbout !== bAbout) return aAbout - bAbout;
    return a.title.localeCompare(b.title);
  });
}

function sortWorks(works: readonly Work[]): Work[] {
  return [...works].sort((a, b) => {
    const aYear = typeof a.year === 'number' ? a.year : -Infinity;
    const bYear = typeof b.year === 'number' ? b.year : -Infinity;
    if (aYear !== bYear) return bYear - aYear;
    return parseTime(b.createdAt) - parseTime(a.createdAt);
  });
}

function sortEvents(events: readonly Event[]): Event[] {
  return [...events].sort((a, b) => {
    const aStart =
      a.timingMode === 'allDay' && a.startsOn
        ? parseTime(`${a.startsOn}T00:00:00Z`)
        : parseTime(a.startsAt);
    const bStart =
      b.timingMode === 'allDay' && b.startsOn
        ? parseTime(`${b.startsOn}T00:00:00Z`)
        : parseTime(b.startsAt);
    if (aStart !== bStart) return bStart - aStart;
    return parseTime(b.createdAt) - parseTime(a.createdAt);
  });
}

function sortPosts(posts: readonly Post[]): Post[] {
  return [...posts].sort(
    (a, b) => parseTime(b.publishedAt) - parseTime(a.publishedAt),
  );
}

function formatLocationName(homeLocation: Info['homeLocation']): string {
  return [homeLocation?.city, homeLocation?.region, homeLocation?.country]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');
}

function renderBlocks(
  blocks: readonly ContentBlock[] | null | undefined,
  origin: string,
  headingOffset: number,
): string {
  if (!blocks?.length) return '';
  const sections: string[] = [];
  for (const block of blocks) {
    if (block.blockType === 'text') {
      const md = lexicalToMarkdown(block.text, {headingOffset, origin});
      if (md) sections.push(md);
    } else if (block.blockType === 'media') {
      const media = publicMedia(block.media);
      if (!media?.url) continue;
      const label = media.alt?.trim() || block.caption?.trim() || 'Media';
      const url = absUrl(media.url, origin);
      const caption =
        block.caption?.trim() && block.caption.trim() !== label
          ? ` — ${block.caption.trim()}`
          : '';
      sections.push(
        `- ${media.mediaKind === 'video' ? 'Video' : 'Image'}: [${label}](${url})${caption}`,
      );
    } else if (block.blockType === 'gallery') {
      const items = (block.items ?? []).flatMap((item) => {
        const media = publicMedia(item.media);
        if (!media?.url) return [];
        const label = media.alt?.trim() || item.caption?.trim() || 'Media';
        const url = absUrl(media.url, origin);
        const caption =
          item.caption?.trim() && item.caption.trim() !== label
            ? ` — ${item.caption.trim()}`
            : '';
        return [
          `- ${media.mediaKind === 'video' ? 'Video' : 'Image'}: [${label}](${url})${caption}`,
        ];
      });
      if (items.length) sections.push(items.join('\n'));
    } else if (block.blockType === 'embed') {
      const label = block.caption?.trim() || 'Embedded media';
      sections.push(`- [${label}](${block.url})`);
    }
  }
  return sections.join('\n\n');
}

export function buildLlmsTxt({
  info,
  pages,
  works,
  events,
  posts,
  origin,
}: LlmsInput): string {
  const name = info.displayName?.trim() || 'Allan Pichardo';
  const description =
    cleanText(info.description) || 'Artist and creative technologist.';
  const lines: string[] = [`# ${name}`, '', `> ${description}`];

  const metaBits: string[] = [];
  const aliases = (info.alternateNames ?? [])
    .map((item) => item.name.trim())
    .filter(Boolean);
  if (aliases.length) metaBits.push(`Also known as: ${aliases.join(', ')}.`);
  const roles = (info.jobTitles ?? [])
    .map((item) => item.title.trim())
    .filter(Boolean);
  if (roles.length) metaBits.push(`Roles: ${roles.join(', ')}.`);
  const location = formatLocationName(info.homeLocation);
  if (location) metaBits.push(`Based in: ${location}.`);
  metaBits.push(
    `Full single-file Markdown dossier: [llms-full.txt](${absUrl('/llms-full.txt', origin)}) · [Sitemap](${absUrl('/sitemap.xml', origin)}).`,
  );
  lines.push('', metaBits.join(' '));

  const sortedPages = sortPages(pages);
  if (sortedPages.length) {
    lines.push('', '## Pages', '');
    for (const page of sortedPages) {
      const url = absUrl(contentPath('pages', page.slug), origin);
      const summary = firstSentence(page.seo?.description || page.summary);
      lines.push(
        summary
          ? `- [${page.title}](${url}): ${summary}`
          : `- [${page.title}](${url})`,
      );
    }
  }

  const sortedWorks = sortWorks(works);
  if (sortedWorks.length) {
    lines.push('', '## Work', '');
    for (const work of sortedWorks) {
      const url = absUrl(contentPath('works', work.slug), origin);
      const qualifiers = [
        work.year ? String(work.year) : '',
        cleanText(work.medium),
      ]
        .filter(Boolean)
        .join(' — ');
      const summary = firstSentence(work.seo?.description || work.summary);
      const prefix = qualifiers
        ? `- [${work.title}](${url}) (${qualifiers})`
        : `- [${work.title}](${url})`;
      lines.push(summary ? `${prefix}: ${summary}` : prefix);
    }
  }

  const sortedEvents = sortEvents(events);
  if (sortedEvents.length) {
    lines.push('', '## Events', '');
    for (const event of sortedEvents) {
      const url = absUrl(contentPath('events', event.slug), origin);
      const typeName =
        typeof event.type === 'object' && event.type ? event.type.name : '';
      const qualifiers = [
        formatEventDateRange(event),
        typeName,
        formatEventLocation(event),
      ]
        .filter(Boolean)
        .join(' — ');
      const summary = firstSentence(event.seo?.description || event.summary);
      const prefix = qualifiers
        ? `- [${event.title}](${url}) (${qualifiers})`
        : `- [${event.title}](${url})`;
      lines.push(summary ? `${prefix}: ${summary}` : prefix);
    }
  }

  const sortedPosts = sortPosts(posts);
  if (sortedPosts.length) {
    lines.push('', '## Writing', '');
    for (const post of sortedPosts) {
      const url = absUrl(contentPath('posts', post.slug), origin);
      const date = formatDate(post.publishedAt);
      const summary = firstSentence(post.seo?.description || post.summary);
      const prefix = date
        ? `- [${post.title}](${url}) (${date})`
        : `- [${post.title}](${url})`;
      lines.push(summary ? `${prefix}: ${summary}` : prefix);
    }
  }

  const profiles = (info.socialProfiles ?? []).filter(
    (profile) => profile.label?.trim() && profile.url?.trim(),
  );
  if (profiles.length) {
    lines.push('', '## Profiles', '');
    for (const profile of profiles) {
      lines.push(`- [${profile.label.trim()}](${profile.url.trim()})`);
    }
  }

  return `${lines.join('\n')}\n`;
}

export function buildLlmsFullTxt({
  info,
  pages,
  works,
  events,
  posts,
  origin,
}: LlmsInput): string {
  const name = info.displayName?.trim() || 'Allan Pichardo';
  const description =
    cleanText(info.description) || 'Artist and creative technologist.';
  const sections: string[] = [`# ${name}\n\n> ${description}`];

  const identityLines: string[] = [`- Website: ${absUrl('/', origin)}`];
  const aliases = (info.alternateNames ?? [])
    .map((item) => item.name.trim())
    .filter(Boolean);
  if (aliases.length) {
    identityLines.push(`- Also known as: ${aliases.join(', ')}`);
  }
  const roles = (info.jobTitles ?? [])
    .map((item) => item.title.trim())
    .filter(Boolean);
  if (roles.length) {
    identityLines.push(`- Roles: ${roles.join(', ')}`);
  }
  const location = formatLocationName(info.homeLocation);
  if (location) {
    identityLines.push(`- Location: ${location}`);
  }
  const alumni = (info.alumniOf ?? [])
    .map((item) =>
      item.url?.trim()
        ? `[${item.name.trim()}](${item.url.trim()})`
        : item.name.trim(),
    )
    .filter(Boolean);
  if (alumni.length) {
    identityLines.push(`- Education: ${alumni.join(', ')}`);
  }
  const memberships = (info.memberOf ?? [])
    .map((item) =>
      item.url?.trim()
        ? `[${item.name.trim()}](${item.url.trim()})`
        : item.name.trim(),
    )
    .filter(Boolean);
  if (memberships.length) {
    identityLines.push(`- Memberships: ${memberships.join(', ')}`);
  }
  const topics = (info.knowsAbout ?? [])
    .map((item) => item.topic.trim())
    .filter(Boolean);
  if (topics.length) {
    identityLines.push(`- Areas of practice: ${topics.join(', ')}`);
  }
  const profiles = (info.socialProfiles ?? []).filter(
    (profile) => profile.label?.trim() && profile.url?.trim(),
  );
  if (profiles.length) {
    identityLines.push(
      `- Profiles: ${profiles.map((p) => `[${p.label.trim()}](${p.url.trim()})`).join(', ')}`,
    );
  }
  sections.push(identityLines.join('\n'));

  const bioMarkdown = lexicalToMarkdown(info.biography, {
    headingOffset: 1,
    origin,
  });
  if (bioMarkdown) {
    sections.push(`## Biography\n\n${bioMarkdown}`);
  }

  const sortedPages = sortPages(pages);
  if (sortedPages.length) {
    const pageSections = sortedPages.map((page) => {
      const parts: string[] = [
        `### ${page.title}`,
        `URL: ${absUrl(contentPath('pages', page.slug), origin)}`,
      ];
      const summary = page.summary?.trim();
      if (summary) parts.push(summary);
      const body = renderBlocks(page.content, origin, 3);
      if (body) parts.push(body);
      return parts.join('\n\n');
    });
    sections.push(`## Pages\n\n${pageSections.join('\n\n')}`);
  }

  const sortedWorks = sortWorks(works);
  if (sortedWorks.length) {
    const workSections = sortedWorks.map((work) => {
      const meta: string[] = [
        `- URL: ${absUrl(contentPath('works', work.slug), origin)}`,
      ];
      if (work.year) meta.push(`- Year: ${work.year}`);
      const category =
        typeof work.category === 'object' && work.category
          ? work.category.name
          : '';
      if (category) meta.push(`- Category: ${category}`);
      if (work.medium?.trim()) meta.push(`- Medium: ${work.medium.trim()}`);
      if (work.dimensions?.trim())
        meta.push(`- Dimensions: ${work.dimensions.trim()}`);
      const tags = (work.tags ?? [])
        .map((tag) => (typeof tag === 'object' && tag ? tag.name : ''))
        .filter(Boolean);
      if (tags.length) meta.push(`- Tags: ${tags.join(', ')}`);
      const parts: string[] = [`### ${work.title}`, meta.join('\n')];
      if (work.summary?.trim()) parts.push(work.summary.trim());
      const body = renderBlocks(work.content, origin, 3);
      if (body) parts.push(body);
      return parts.join('\n\n');
    });
    sections.push(`## Work\n\n${workSections.join('\n\n')}`);
  }

  const sortedEvents = sortEvents(events);
  if (sortedEvents.length) {
    const eventSections = sortedEvents.map((event) => {
      const meta: string[] = [
        `- URL: ${absUrl(contentPath('events', event.slug), origin)}`,
      ];
      const typeName =
        typeof event.type === 'object' && event.type ? event.type.name : '';
      if (typeName) meta.push(`- Type: ${typeName}`);
      const dateRange = formatEventDateRange(event);
      if (dateRange) meta.push(`- Date: ${dateRange}`);
      const loc = formatEventLocation(event);
      if (loc) meta.push(`- Location: ${loc}`);
      if (event.eventURL?.trim())
        meta.push(`- External URL: ${event.eventURL.trim()}`);
      const parts: string[] = [`### ${event.title}`, meta.join('\n')];
      if (event.summary?.trim()) parts.push(event.summary.trim());
      const body = renderBlocks(event.content, origin, 3);
      if (body) parts.push(body);
      return parts.join('\n\n');
    });
    sections.push(`## Events\n\n${eventSections.join('\n\n')}`);
  }

  const sortedPosts = sortPosts(posts);
  if (sortedPosts.length) {
    const postSections = sortedPosts.map((post) => {
      const meta: string[] = [
        `- URL: ${absUrl(contentPath('posts', post.slug), origin)}`,
      ];
      const published = formatDate(post.publishedAt);
      if (published) meta.push(`- Published: ${published}`);
      const tags = (post.tags ?? [])
        .map((tag) => (typeof tag === 'object' && tag ? tag.name : ''))
        .filter(Boolean);
      if (tags.length) meta.push(`- Tags: ${tags.join(', ')}`);
      const parts: string[] = [`### ${post.title}`, meta.join('\n')];
      if (post.summary?.trim()) parts.push(post.summary.trim());
      const body = renderBlocks(post.content, origin, 3);
      if (body) parts.push(body);
      return parts.join('\n\n');
    });
    sections.push(`## Writing\n\n${postSections.join('\n\n')}`);
  }

  return `${sections.join('\n\n')}\n`;
}
