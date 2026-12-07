import {afterEach, describe, expect, it} from 'vitest';
import type {Event, Info, Media, Page, Post, Work} from '../payload-types';
import robots from '../app/robots';
import {lexicalToMarkdown} from './lexical-markdown';
import {buildLlmsFullTxt, buildLlmsTxt} from './llms';

const origin = 'https://allanpichardo.com';
const dates = {
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-02-01T00:00:00.000Z',
};

const sampleText = {
  root: {
    type: 'root',
    version: 1,
    direction: null,
    format: '' as const,
    indent: 0,
    children: [
      {
        type: 'heading',
        tag: 'h1',
        version: 1,
        children: [{type: 'text', text: 'Selected Exhibitions', format: 1}],
      },
      {
        type: 'paragraph',
        version: 1,
        children: [
          {type: 'text', text: '2026', format: 0},
          {type: 'tab'},
          {type: 'text', text: 'Soul of the Hyperreal', format: 2},
          {type: 'tab'},
          {type: 'tab'},
          {
            type: 'text',
            text: 'Carnation Contemporary, Portland, OR',
            format: 0,
          },
        ],
      },
      {
        type: 'paragraph',
        version: 1,
        children: [
          {type: 'text', text: 'See ', format: 0},
          {
            type: 'link',
            fields: {url: '/work/machine-gaze'},
            children: [{type: 'text', text: 'Machine Gaze', format: 0}],
          },
          {type: 'text', text: ' and ', format: 0},
          {
            type: 'link',
            fields: {url: 'javascript:alert(1)'},
            children: [{type: 'text', text: 'unsafe', format: 0}],
          },
          {type: 'text', text: '.', format: 0},
        ],
      },
      {
        type: 'list',
        listType: 'bullet',
        version: 1,
        children: [
          {
            type: 'listitem',
            children: [{type: 'text', text: 'First item', format: 0}],
          },
          {
            type: 'listitem',
            children: [{type: 'text', text: 'Second item', format: 16}],
          },
        ],
      },
    ],
  },
};

const readyImage: Media = {
  id: 10,
  alt: 'Machine Gaze mounted on wall',
  mediaKind: 'image',
  processingStatus: 'ready',
  url: '/api/media/file/mg-primary.webp',
  mimeType: 'image/webp',
  width: 1200,
  height: 800,
  ...dates,
};

const info: Info = {
  id: 1,
  displayName: 'Allan Pichardo',
  siteTitle: 'Allan Pichardo',
  description:
    'New media artist and software engineer based in Portland, Oregon.',
  alternateNames: [{name: 'My Love MHz'}],
  jobTitles: [{title: 'New Media Artist'}, {title: 'Software Engineer'}],
  homeLocation: {city: 'Portland', region: 'Oregon', country: 'United States'},
  alumniOf: [{name: 'Concordia University', url: 'https://www.concordia.ca'}],
  memberOf: [
    {name: 'Carnation Contemporary', url: 'https://carnationcontemporary.com'},
  ],
  knowsAbout: [
    {topic: 'Interactive installations'},
    {topic: 'Machine learning'},
  ],
  socialProfiles: [
    {label: 'GitHub', url: 'https://github.com/allanpichardo'},
    {label: 'Instagram', url: 'https://instagram.com/mylovemhz'},
  ],
};

const pages: Page[] = [
  {
    id: 1,
    title: 'About',
    slug: 'about',
    schemaType: 'AboutPage',
    summary: 'Dominican American new media artist based in Portland, Oregon.',
    content: [{blockType: 'text', text: sampleText}],
    ...dates,
  },
];

const works: Work[] = [
  {
    id: 2,
    title: 'Talkinghead',
    slug: 'talkinghead',
    schemaTypes: ['VisualArtwork'],
    year: 2021,
    medium: 'CRT television, chatbots',
    summary: 'Satirical interactive news program.',
    ...dates,
  },
  {
    id: 3,
    title: 'Machine Gaze',
    slug: 'machine-gaze',
    schemaTypes: ['VisualArtwork', 'SoftwareApplication'],
    year: 2023,
    medium: 'Video, custom neural network',
    dimensions: '20" x 20"',
    summary: 'A generative self-portrait built from personal online archives.',
    content: [
      {
        blockType: 'gallery',
        items: [{media: readyImage, caption: 'Installation view'}],
      },
      {
        blockType: 'embed',
        url: 'https://www.youtube.com/watch?v=_8Iinsx8PlY',
        caption: 'Interview video',
      },
    ],
    ...dates,
  },
];

const events: Event[] = [
  {
    id: 4,
    title: 'The AI Art Magazine Interview: Machine Gaze',
    slug: 'ai-art-interview',
    timingMode: 'timed',
    startsAt: '2025-09-20T18:00:00.000Z',
    timezone: 'America/Los_Angeles',
    venue: 'Instagram Live',
    eventURL: 'https://www.youtube.com/watch?v=_8Iinsx8PlY',
    summary: 'Discussion of Machine Gaze.',
    ...dates,
  },
];

const posts: Post[] = [
  {
    id: 5,
    title: 'Real-time 3D Motion Capture with 2D Webcam Input',
    slug: 'real-time-3d-motion-capture',
    publishedAt: '2024-12-07T03:05:11.000Z',
    summary: 'Using pose estimation to create head-tracked parallax.',
    ...dates,
  },
];

describe('lexicalToMarkdown', () => {
  it('converts headings with offset, tabs, safe links, formatting, and lists', () => {
    const md = lexicalToMarkdown(sampleText, {headingOffset: 3, origin});
    expect(md).toContain('#### **Selected Exhibitions**');
    expect(md).toContain(
      '2026 — *Soul of the Hyperreal* — Carnation Contemporary, Portland, OR',
    );
    expect(md).toContain(
      'See [Machine Gaze](https://allanpichardo.com/work/machine-gaze) and unsafe.',
    );
    expect(md).toContain('- First item\n- `Second item`');
  });
});

describe('llms.txt and llms-full.txt builders', () => {
  it('builds a concise, sorted /llms.txt index with canonical links', () => {
    const txt = buildLlmsTxt({info, pages, works, events, posts, origin});
    expect(txt).toContain('# Allan Pichardo');
    expect(txt).toContain('> New media artist and software engineer');
    expect(txt).toContain('Also known as: My Love MHz.');
    expect(txt).toContain(
      '[llms-full.txt](https://allanpichardo.com/llms-full.txt)',
    );
    expect(txt.indexOf('Machine Gaze')).toBeLessThan(
      txt.indexOf('Talkinghead'),
    );
    expect(txt).toContain('Online (Instagram Live)');
    expect(txt).toContain('[GitHub](https://github.com/allanpichardo)');
  });

  it('builds a full /llms-full.txt dossier including blocks and published media', () => {
    const full = buildLlmsFullTxt({info, pages, works, events, posts, origin});
    expect(full).toContain('- Also known as: My Love MHz');
    expect(full).toContain(
      '- Education: [Concordia University](https://www.concordia.ca)',
    );
    expect(full).toContain(
      '- Memberships: [Carnation Contemporary](https://carnationcontemporary.com)',
    );
    expect(full).toContain(
      '2026 — *Soul of the Hyperreal* — Carnation Contemporary, Portland, OR',
    );
    expect(full).toContain(
      '- Image: [Machine Gaze mounted on wall](https://allanpichardo.com/api/media/file/mg-primary.webp) — Installation view',
    );
    expect(full).toContain(
      '- [Interview video](https://www.youtube.com/watch?v=_8Iinsx8PlY)',
    );
  });
});

describe('robots.ts', () => {
  const originalUrl = process.env.ARTIST_URL;
  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.ARTIST_URL;
    } else {
      process.env.ARTIST_URL = originalUrl;
    }
  });

  it('allows public content and media files, disallows admin/api, and sets Content-Signal and Sitemap', () => {
    process.env.ARTIST_URL = origin;
    expect(robots()).toEqual({
      rules: {
        userAgent: '*',
        allow: ['/', '/api/media/file/'],
        disallow: ['/admin/', '/api/'],
        other: {
          'Content-Signal': 'search=yes, ai-input=yes, ai-train=no',
        },
      },
      sitemap: 'https://allanpichardo.com/sitemap.xml',
    });
  });
});
