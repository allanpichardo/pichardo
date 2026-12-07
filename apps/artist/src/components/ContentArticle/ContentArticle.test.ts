import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, it} from 'vitest';
import type {Event, Info, Media, Page, Post, Work} from '../../payload-types';
import type {ContentEntry} from '../../seo/build-seo';
import {ContentArticle} from './ContentArticle';

const dates = {
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const sampleText = {
  root: {
    type: 'root',
    version: 1,
    direction: null,
    format: '',
    indent: 0,
    children: [
      {
        type: 'paragraph',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          {
            type: 'text',
            version: 1,
            text: 'A study in repetition.',
            format: 0,
          },
        ],
      },
    ],
  },
} satisfies NonNullable<Info['biography']>;

const sampleImage = {
  id: 1,
  ...dates,
  alt: 'A yellow circle and pink rectangle over a blue grid on navy.',
  mediaKind: 'image',
  url: '/api/media/file/study-01.webp',
  width: 960,
  height: 600,
} satisfies Media;

const sampleVideo = {
  id: 3,
  ...dates,
  alt: 'A silent three-second study of a yellow square moving across a navy grid.',
  mediaKind: 'video',
  url: '/api/media/file/motion-study.mp4',
  width: 640,
  height: 400,
  duration: 3,
  video: {
    mp4: {url: '/api/media/file/motion-study.mp4'},
    poster: {url: '/api/media/file/study-01.webp'},
    preview: {url: '/api/media/file/motion-study.gif'},
  },
} satisfies Media;

const timedEvent = {
  id: 1,
  ...dates,
  title: 'Listening room',
  slug: 'sample-listening-room',
  timingMode: 'timed',
  startsAt: '2026-11-20T03:00:00Z',
  endsAt: '2026-11-20T05:00:00Z',
  timezone: 'America/Los_Angeles',
  type: {id: 1, name: 'Performance', slug: 'performance', ...dates},
  venue: 'Sample studio',
  address: {street: '123 Example Street', city: 'Los Angeles', region: 'CA'},
  eventURL: 'https://example.com/event',
} satisfies Event;

const allDayEvent = {
  id: 2,
  ...dates,
  title: 'Open studio',
  slug: 'sample-open-studio',
  timingMode: 'allDay',
  startsOn: '2026-11-21',
  endsOn: '2026-11-22',
  venue: 'Sample gallery',
  content: [
    {blockType: 'text', text: sampleText},
    {blockType: 'media', media: sampleImage, caption: 'Studio view'},
    {
      blockType: 'gallery',
      items: [{media: sampleImage, caption: 'Gallery view'}],
    },
    {
      blockType: 'embed',
      url: 'https://example.com/program',
      caption: 'Program notes',
    },
  ],
} satisfies Event;

const sampleWork = {
  id: 1,
  ...dates,
  title: 'Field notes',
  slug: 'sample-field-notes',
  summary: 'A sample description of a generative installation.',
  heroMedia: sampleImage,
  category: {id: 1, name: 'Installation', slug: 'installation', ...dates},
  year: 2026,
  medium: 'Software, projection, sound',
  dimensions: 'Variable',
  schemaTypes: ['CreativeWork'],
  tags: [
    {id: 1, name: 'Generative systems', slug: 'generative-systems', ...dates},
    {id: 2, name: 'Sound', slug: 'sound', ...dates},
  ],
  content: [{blockType: 'text', text: sampleText}],
} satisfies Work;

const samplePost = {
  id: 1,
  ...dates,
  title: 'Notes on repetition',
  slug: 'sample-notes-on-repetition',
  summary: 'A sample studio journal entry.',
  publishedAt: '2026-11-15T00:00:00Z',
  tags: [
    {id: 1, name: 'Process', slug: 'process', ...dates},
    {id: 2, name: 'Studio notes', slug: 'studio-notes', ...dates},
  ],
  content: [{blockType: 'text', text: sampleText}],
} satisfies Post;

const samplePage = {
  id: 1,
  ...dates,
  title: 'About the studio',
  slug: 'sample-about-the-studio',
  summary: 'An example of a general content page.',
  schemaType: 'AboutPage',
  content: [{blockType: 'text', text: sampleText}],
} satisfies Page;

const entries = [
  {kind: 'works', doc: sampleWork},
  {kind: 'posts', doc: samplePost},
  {kind: 'events', doc: timedEvent},
  {kind: 'events', doc: allDayEvent},
  {kind: 'pages', doc: samplePage},
] satisfies ContentEntry[];

it('renders public article markup for every content type', () => {
  for (const entry of entries) {
    const rendered = renderToStaticMarkup(
      createElement(ContentArticle, {entry}),
    );
    const article = rendered.replace(/^(?:<link\b[^>]*\/>)+/, '');
    expect(article.startsWith('<article ')).toBe(true);
    expect(article).toContain(entry.doc.title);
  }
});

it('renders work hero eyebrow, 16:9 hero media, and dimensions without duplicating metadata or exposing IDs', () => {
  const html = renderToStaticMarkup(
    createElement(ContentArticle, {
      entry: {
        kind: 'works',
        doc: {...sampleWork, tags: [42, ...sampleWork.tags]},
      },
    }),
  );
  expect(html).toContain('class="Hero');
  expect(html).toContain('<time dateTime="2026">2026</time>');
  expect(html).toContain('Software, projection, sound');
  expect(html).toContain('Installation, Generative systems, Sound');
  expect(html).toContain('Field notes</h1>');
  expect(html).toContain('data-aspect-ratio="16:9"');
  expect(html).toContain('<dt>Dimensions</dt><dd>Variable</dd>');
  expect(html).not.toContain('<dt>Year</dt>');
  expect(html).not.toContain('<dt>Medium</dt>');
  expect(html).not.toContain('42');

  const withoutMediaOrDimensions = renderToStaticMarkup(
    createElement(ContentArticle, {
      entry: {
        kind: 'works',
        doc: {
          ...sampleWork,
          heroMedia: null,
          dimensions: null,
          category: null,
          tags: [42],
        },
      },
    }),
  );
  expect(withoutMediaOrDimensions).not.toContain('<img');
  expect(withoutMediaOrDimensions).not.toContain('<video');
  expect(withoutMediaOrDimensions).not.toContain('WorkMetadata');
  expect(withoutMediaOrDimensions).not.toContain('42');
});

it('renders looping muted video hero media when heroMedia is a video', () => {
  const html = renderToStaticMarkup(
    createElement(ContentArticle, {
      entry: {
        kind: 'pages',
        doc: {...samplePage, heroMedia: sampleVideo},
      },
    }),
  );
  expect(html).toContain('<video');
  expect(html).toContain('autoPlay=""');
  expect(html).toContain('loop=""');
  expect(html).toContain('playsInline=""');
  expect(html).toContain('src="/api/media/file/motion-study.mp4"');
  expect(html).toContain('data-aspect-ratio="16:9"');
});

it('keeps publication dates and timed and all-day event dates in their intended timezones in the hero eyebrow', () => {
  const post = renderToStaticMarkup(
    createElement(ContentArticle, {entry: {kind: 'posts', doc: samplePost}}),
  );
  expect(post).toContain(
    '<time dateTime="2026-11-15T00:00:00Z">November 15, 2026</time>',
  );
  expect(post).toContain('Process, Studio notes');

  const timed = renderToStaticMarkup(
    createElement(ContentArticle, {entry: {kind: 'events', doc: timedEvent}}),
  );
  expect(timed).toContain('November 19, 2026 at 7:00 PM');
  expect(timed).toContain('America/Los_Angeles');
  expect(timed).toContain('Performance');
  expect(timed).toContain('Sample studio');

  const allDay = renderToStaticMarkup(
    createElement(ContentArticle, {entry: {kind: 'events', doc: allDayEvent}}),
  );
  expect(allDay).toContain('November 21, 2026');
  expect(allDay).toContain('November 22, 2026');
  expect(allDay).toContain('Sample gallery');
});

it('renders event content blocks alongside EventDetails and omits EventDetails when empty', () => {
  const withDetails = renderToStaticMarkup(
    createElement(ContentArticle, {entry: {kind: 'events', doc: allDayEvent}}),
  );
  expect(withDetails).toContain('class="EventDetails');
  expect(withDetails).toContain('Sample gallery');
  expect(withDetails).toContain('class="ContentBlocks');
  expect(withDetails).toContain('A study in repetition.');
  expect(withDetails).toContain('Studio view');
  expect(withDetails).toContain('class="MediaGallery');
  expect(withDetails).toContain('href="https://example.com/program"');

  const contentOnly = renderToStaticMarkup(
    createElement(ContentArticle, {
      entry: {
        kind: 'events',
        doc: {
          ...allDayEvent,
          venue: null,
          address: {},
          eventURL: null,
        },
      },
    }),
  );
  expect(contentOnly).not.toContain('EventDetails');
  expect(contentOnly).toContain('class="ContentBlocks');
  expect(contentOnly).toContain('A study in repetition.');
});
