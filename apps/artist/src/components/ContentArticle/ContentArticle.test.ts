import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, it} from 'vitest';
import type {ContentEntry} from '../../seo/build-seo';
import {ContentArticle} from './ContentArticle';
import {Styleguide} from '../Styleguide/Styleguide';
import {
  allDayEvent,
  samplePage,
  samplePost,
  sampleVideo,
  sampleWork,
  timedEvent,
} from '../Styleguide/fixtures';

const entries = [
  {kind: 'works', doc: sampleWork},
  {kind: 'posts', doc: samplePost},
  {kind: 'events', doc: timedEvent},
  {kind: 'events', doc: allDayEvent},
  {kind: 'pages', doc: samplePage},
] satisfies ContentEntry[];

it('previews the public article markup for every content type in the styleguide', () => {
  const guide = renderToStaticMarkup(createElement(Styleguide));
  for (const entry of entries) {
    const rendered = renderToStaticMarkup(
      createElement(ContentArticle, {entry}),
    );
    const article = rendered.replace(/^(?:<link\b[^>]*\/>)+/, '');
    expect(article.startsWith('<article ')).toBe(true);
    expect(guide).toContain(article);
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
  expect(html).toContain('src="/styleguide/motion-study.mp4"');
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
