import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect, it} from 'vitest';
import {CPPN} from './CPPN/CPPN';
import {ContentBlocks} from './ContentBlocks/ContentBlocks';
import {FormattedText} from './FormattedText/FormattedText';
import {Hero} from './Hero/Hero';
import {MediaFigure} from './MediaFigure/MediaFigure';
import {isMonochromeBackgroundPath} from './SiteLayout/SiteBackground';
import {SiteLayout} from './SiteLayout/SiteLayout';
import {SiteNavigation} from './SiteNavigation/SiteNavigation';
import {ContentList} from './ContentList/ContentList';
import {resolveHeadTags} from '../content/head-tags';
import type {Media, Work} from '../payload-types';

const dates = {
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};
const image: Media = {
  id: 1,
  alt: 'An image',
  mediaKind: 'image',
  url: '/image.webp',
  ...dates,
};

it('renders public images and video sources, and omits unresolved media', () => {
  expect(renderToStaticMarkup(createElement(MediaFigure, {value: 123}))).toBe(
    '',
  );
  const imageHTML = renderToStaticMarkup(
    createElement(MediaFigure, {value: image, caption: 'Caption'}),
  );
  expect(imageHTML).toContain('alt="An image"');
  expect(imageHTML).toContain('<figcaption>Caption</figcaption>');
  const video: Media = {
    id: 2,
    alt: 'Video',
    mediaKind: 'video',
    url: '/video.webm',
    video: {
      webm: {url: '/video.webm'},
      mp4: {url: '/video.mp4'},
      poster: {url: '/poster.webp'},
    },
    ...dates,
  };
  const html = renderToStaticMarkup(createElement(MediaFigure, {value: video}));
  expect(html).toContain('<video');
  expect(html).toContain('src="/video.webm"');
  expect(html).toContain('src="/video.mp4"');
  expect(html).toContain('poster="/poster.webp"');
  expect(html).toContain('data-theme="neutral"');
  expect(html).toContain('aria-label="Video"');
  expect(html).toContain('Download video');
  expect(html).not.toContain('<video controls');
});

it('uses Video.js for video embeds and retains audio provider iframes and captions', () => {
  const blocks: Work['content'] = [
    {blockType: 'embed', url: 'https://youtu.be/aqz-KE-bpKQ', caption: 'Film'},
    {blockType: 'embed', url: 'https://vimeo.com/123456'},
    {blockType: 'embed', url: 'https://soundcloud.com/artist/track'},
    {blockType: 'embed', url: 'https://open.spotify.com/track/abc123'},
  ];
  const html = renderToStaticMarkup(createElement(ContentBlocks, {blocks}));
  expect(html).toContain('data-video-provider="youtube"');
  expect(html).toContain('data-video-provider="vimeo"');
  expect(html.match(/data-theme="neutral"/g)).toHaveLength(2);
  expect(html).toContain('<figcaption>Film</figcaption>');
  expect(html).toContain('Watch on YouTube');
  expect(html).toContain('Watch on Vimeo');
  expect(html).toContain('https://w.soundcloud.com/player/');
  expect(html).toContain('https://open.spotify.com/embed/track/abc123');
});

it('defaults missing and null image ratios to fit and forwards block and gallery choices', () => {
  for (const aspectRatio of [undefined, null, 'fit', '5:4', '4:5'] as const) {
    const html = renderToStaticMarkup(
      createElement(MediaFigure, {value: image, aspectRatio}),
    );
    expect(html).toContain(`data-aspect-ratio="${aspectRatio ?? 'fit'}"`);
  }
  const blocks: Work['content'] = [
    {blockType: 'media', media: image, aspectRatio: '5:4'},
    {
      blockType: 'gallery',
      items: [{media: image, aspectRatio: '4:5'}, {media: image}],
    },
  ];
  const html = renderToStaticMarkup(createElement(ContentBlocks, {blocks}));
  expect(html.match(/data-aspect-ratio="[^"]+"/g)).toEqual([
    'data-aspect-ratio="5:4"',
    'data-aspect-ratio="4:5"',
    'data-aspect-ratio="fit"',
  ]);
});

it('preserves gallery ordering and renders safe link fallbacks for unsupported embeds', () => {
  const blocks: Work['content'] = [
    {
      blockType: 'gallery',
      items: [
        {media: image, caption: 'First'},
        {media: image, caption: 'Second'},
      ],
    },
    {
      blockType: 'embed',
      url: 'https://example.com/project',
      caption: 'Project link',
    },
    {blockType: 'embed', url: 'javascript:alert(1)'},
  ];
  const html = renderToStaticMarkup(createElement(ContentBlocks, {blocks}));
  expect(html.indexOf('First')).toBeLessThan(html.indexOf('Second'));
  expect(html).toContain('href="https://example.com/project"');
  expect(html).not.toContain('javascript:');
});

it('escapes rich text and rejects unsafe rich-text links', () => {
  const html = renderToStaticMarkup(
    createElement(FormattedText, {
      data: {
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
              children: [
                {
                  type: 'link',
                  version: 1,
                  fields: {url: 'javascript:alert(1)'},
                  children: [
                    {
                      type: 'text',
                      version: 1,
                      text: '<script>alert(1)</script>',
                      format: 0,
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    }),
  );
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('javascript:');
  expect(html).toContain('&lt;script&gt;');
});

it('renders SiteNavigation brand, hamburger trigger, and slide-in drawer links', () => {
  const html = renderToStaticMarkup(
    createElement(SiteNavigation, {
      items: [
        {id: 'home', label: 'Home', href: '/', external: false, newTab: false},
        {
          id: 'blog',
          label: 'Blog',
          href: '/blog',
          external: false,
          newTab: false,
        },
        {
          id: 'ext',
          label: 'Instagram',
          href: 'https://instagram.com/example',
          external: true,
          newTab: true,
        },
      ],
    }),
  );
  expect(html).toContain('class="SiteNavigation');
  expect(html).toContain('>Allan Pichardo</a>');
  expect(html).toContain('aria-label="Open navigation menu"');
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain('role="dialog"');
  expect(html).toContain('aria-label="Site navigation"');
  expect(html).toContain('aria-label="Main navigation"');
  expect(html).toContain('href="/blog"');
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
});

it('renders ContentList filter toggles and rows for Work, Events, and Writing', () => {
  const html = renderToStaticMarkup(
    createElement(ContentList, {
      items: [
        {
          id: 'work:1',
          kind: 'work',
          title: 'Solar Field',
          href: '/work/solar-field',
          details: 'Light & Code, Installation, Shaders',
          year: 2025,
        },
        {
          id: 'events:1',
          kind: 'events',
          title: 'Winter Show',
          href: '/events/winter-show',
          details: 'Exhibition, Gallery, Los Angeles',
          year: 2026,
        },
        {
          id: 'writing:1',
          kind: 'writing',
          title: 'Untitled Study',
          href: '/blog/untitled-study',
          details: '',
          year: null,
        },
      ],
    }),
  );
  expect(html).toContain('class="ContentList');
  expect(html).toContain('aria-label="Projects"');
  expect(html).toContain('aria-label="Filter projects"');
  expect(html).toContain('aria-pressed="true">All</button>');
  expect(html).toContain('aria-pressed="false">Work</button>');
  expect(html).toContain('aria-pressed="false">Events</button>');
  expect(html).toContain('aria-pressed="false">Writing</button>');
  expect(html).toContain('href="/work/solar-field"');
  expect(html).toContain('Solar Field');
  expect(html).toContain('Light &amp; Code, Installation, Shaders');
  expect(html).toContain('href="/events/winter-show"');
  expect(html).toContain('href="/blog/untitled-study"');
  expect(html).toContain('<time dateTime="2025"');
  expect(html).toContain('<time dateTime="2026"');
  expect(html.match(/<time /g)).toHaveLength(2);

  const emptyHTML = renderToStaticMarkup(
    createElement(ContentList, {items: []}),
  );
  expect(emptyHTML).toContain('No entries yet.');

  const prefilteredHTML = renderToStaticMarkup(
    createElement(ContentList, {
      items: [
        {
          id: 'work:1',
          kind: 'work',
          title: 'Solar Field',
          href: '/work/solar-field',
          details: 'Light & Code',
          year: 2025,
        },
        {
          id: 'writing:1',
          kind: 'writing',
          title: 'Untitled Study',
          href: '/blog/untitled-study',
          details: '',
          year: null,
        },
      ],
      initialFilter: 'writing',
    }),
  );
  expect(prefilteredHTML).toContain('aria-pressed="false">All</button>');
  expect(prefilteredHTML).toContain('aria-pressed="true">Writing</button>');
  expect(prefilteredHTML).toContain('Untitled Study');
  expect(prefilteredHTML).not.toContain('Solar Field');

  const emptyWritingHTML = renderToStaticMarkup(
    createElement(ContentList, {items: [], initialFilter: 'writing'}),
  );
  expect(emptyWritingHTML).toContain('No writing yet.');
});

it('renders CPPN color and monochrome states and uses monochrome off the home route', () => {
  const colorHTML = renderToStaticMarkup(createElement(CPPN));
  expect(colorHTML).toContain('data-monochrome="false"');
  expect(colorHTML).toContain(
    'animated color field generated by a compositional pattern producing network',
  );

  const monochromeHTML = renderToStaticMarkup(
    createElement(CPPN, {config: {color: {monochrome: true}}}),
  );
  expect(monochromeHTML).toContain('data-monochrome="true"');
  expect(monochromeHTML).toContain(
    'animated monochrome field generated by a compositional pattern producing network',
  );

  expect(isMonochromeBackgroundPath('/')).toBe(false);
  expect(isMonochromeBackgroundPath('/about')).toBe(true);
  expect(isMonochromeBackgroundPath('/blog')).toBe(true);
  expect(isMonochromeBackgroundPath('/blog/hello-world')).toBe(true);
  expect(isMonochromeBackgroundPath('/work/solar-field')).toBe(true);
  expect(isMonochromeBackgroundPath('/events/winter-show')).toBe(true);
  expect(isMonochromeBackgroundPath(null)).toBe(true);
});

it('renders Hero with required h1, optional eyebrow lines, and optional 16:9 image or muted looping video', () => {
  const minimal = renderToStaticMarkup(
    createElement(Hero, {title: 'Minimal page'}),
  );
  expect(minimal).toContain('class="Hero');
  expect(minimal).toContain('<h1');
  expect(minimal).toContain('Minimal page</h1>');
  expect(minimal).not.toContain('<img');
  expect(minimal).not.toContain('<video');

  const withImage = renderToStaticMarkup(
    createElement(Hero, {
      title: 'Solar Field',
      date: '2026',
      medium: 'Software, light',
      taxonomy: ['Installation', 'Shaders', 'installation', null, 'Sound'],
      media: image,
    }),
  );
  expect(withImage).toContain('2026');
  expect(withImage).toContain('Software, light');
  expect(withImage).toContain('Installation, Shaders, Sound');
  expect(withImage).toContain('<img');
  expect(withImage).toContain('src="/image.webp"');
  expect(withImage).toContain('alt="An image"');
  expect(withImage).toContain('data-aspect-ratio="16:9"');

  const video: Media = {
    id: 2,
    alt: 'Looping work',
    mediaKind: 'video',
    url: '/loop.webm',
    video: {
      webm: {url: '/loop.webm'},
      mp4: {url: '/loop.mp4'},
      poster: {url: '/loop-poster.webp'},
    },
    ...dates,
  };
  const withVideo = renderToStaticMarkup(
    createElement(Hero, {title: 'Motion study', media: video}),
  );
  expect(withVideo).toContain('<video');
  expect(withVideo).toContain('autoPlay=""');
  expect(withVideo).toContain('loop=""');
  expect(withVideo).toContain('playsInline=""');
  expect(withVideo).toContain('poster="/loop-poster.webp"');
  expect(withVideo).toContain('src="/loop.webm"');
  expect(withVideo).toContain('src="/loop.mp4"');
  expect(withVideo).toContain('aria-label="Looping work"');
  expect(withVideo).toContain('data-aspect-ratio="16:9"');
  expect(withVideo).not.toContain('controls');

  const withUnresolvedMedia = renderToStaticMarkup(
    createElement(Hero, {title: 'Unresolved', media: 999}),
  );
  expect(withUnresolvedMedia).not.toContain('<img');
  expect(withUnresolvedMedia).not.toContain('<video');
});

it('injects parsed tracking HTML and scripts directly inside SiteLayout <head>', () => {
  const headTags = resolveHeadTags({
    tags: [
      {
        id: 'analytics',
        name: 'Analytics',
        enabled: true,
        code: `
          <!-- Analytics -->
          <meta name="site-verify" content="token-123" />
          <script async src="https://analytics.example.test/tag.js" data-site="artist"></script>
          <script>window.__tracking = 1 < 2;</script>
          <noscript><img src="https://analytics.example.test/pixel.gif" /></noscript>
        `,
      },
      {
        id: 'off',
        name: 'Disabled',
        enabled: false,
        code: '<meta name="should-not-render" content="nope" />',
      },
    ],
  });

  const html = renderToStaticMarkup(
    createElement(
      SiteLayout,
      {
        className: 'font-vars',
        navigationItems: [],
        headTags,
      },
      createElement('main', null, 'Body'),
    ),
  );

  const headMatch = /<head>([\s\S]*?)<\/head>/.exec(html);
  expect(headMatch).not.toBeNull();
  const headHTML = headMatch?.[1] ?? '';

  expect(headHTML).toContain('<meta name="site-verify" content="token-123"/>');
  expect(headHTML).toContain(
    '<script async="" src="https://analytics.example.test/tag.js" data-site="artist"></script>',
  );
  expect(headHTML).toContain('<script>window.__tracking = 1 < 2;</script>');
  expect(headHTML).toContain(
    '<noscript><img src="https://analytics.example.test/pixel.gif" /></noscript>',
  );
  expect(headHTML).not.toContain('should-not-render');
});
