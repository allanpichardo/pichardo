import type {Event, Info, Media, Page, Post, Work} from '../../payload-types';

const dates = {
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

export const sampleText = {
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
            text: 'A study in repetition. ',
            format: 1,
          },
          {
            type: 'text',
            version: 1,
            text: 'Small rules produce shifting patterns of color and sound. This paragraph comes through the same rich-text renderer as published content. ',
            format: 0,
          },
          {
            type: 'link',
            version: 1,
            fields: {
              url: '#content-elements',
              newTab: false,
              linkType: 'custom',
            },
            children: [
              {
                type: 'text',
                version: 1,
                text: 'Compare the text elements.',
                format: 0,
              },
            ],
          },
        ],
      },
      {
        type: 'quote',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          {
            type: 'text',
            version: 1,
            text: 'What changes when a pattern begins to listen?',
            format: 2,
          },
        ],
      },
    ],
  },
} satisfies NonNullable<Info['biography']>;

export const sampleImage = {
  id: 1,
  ...dates,
  alt: 'A yellow circle and pink rectangle over a blue grid on navy.',
  mediaKind: 'image',
  url: '/styleguide/study-01.svg',
  width: 960,
  height: 600,
} satisfies Media;

const secondImage = {
  id: 2,
  ...dates,
  alt: 'Purple and navy bars alternating with blue, pink, and yellow on white.',
  mediaKind: 'image',
  url: '/styleguide/study-02.svg',
  width: 960,
  height: 600,
} satisfies Media;

export const sampleVideo = {
  id: 3,
  ...dates,
  alt: 'A silent three-second study of a yellow square moving across a navy grid.',
  mediaKind: 'video',
  url: '/styleguide/motion-study.mp4',
  width: 640,
  height: 400,
  duration: 3,
  video: {
    mp4: {url: '/styleguide/motion-study.mp4'},
    poster: {url: '/styleguide/study-01.svg'},
    preview: {url: '/styleguide/motion-study.gif'},
  },
} satisfies Media;

export const gallery = [
  {
    blockType: 'gallery',
    items: [
      {
        media: sampleImage,
        aspectRatio: '4:5',
        caption: '01 / Shape and field. Local sample artwork.',
      },
      {
        media: secondImage,
        aspectRatio: '5:4',
        caption: '02 / Rhythm and interval. Local sample artwork.',
      },
      {
        media: sampleImage,
        caption: '03 / Shape and field at its natural proportions.',
      },
      {
        media: secondImage,
        aspectRatio: '4:5',
        caption: '04 / A portrait crop of rhythm and interval.',
      },
      {
        media: sampleVideo,
        caption: '05 / Motion study. Play the video in the lightbox.',
      },
      {
        media: secondImage,
        aspectRatio: '5:4',
        caption: '06 / Rhythm and interval, landscape crop.',
      },
      {
        media: sampleImage,
        caption:
          '07 / Extended installation notes. ' +
          'The work combines projected shapes, repeated intervals, and shifting fields of color. '.repeat(
            30,
          ),
      },
      {
        media: {
          ...sampleVideo,
          video: {mp4: {url: '/styleguide/motion-study.mp4'}},
        },
        caption: '08 / Video without a poster.',
      },
    ],
  },
  {blockType: 'gallery', items: [{media: secondImage}]},
] satisfies NonNullable<Work['content']>;

export const embeds = [
  {
    provider: 'YouTube',
    block: {
      blockType: 'embed',
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      caption: 'YouTube / Big Buck Bunny, Blender Foundation. External sample.',
    },
  },
  {
    provider: 'Vimeo',
    block: {
      blockType: 'embed',
      url: 'https://vimeo.com/76979871',
      caption: 'Vimeo / External video sample.',
    },
  },
  {
    provider: 'SoundCloud',
    block: {
      blockType: 'embed',
      url: 'https://soundcloud.com/forss/flickermood',
      caption: 'SoundCloud / Flickermood, Forss. External sample.',
    },
  },
  {
    provider: 'Spotify',
    block: {
      blockType: 'embed',
      url: 'https://open.spotify.com/track/69kOkLUCkxIZYexIgSG8rq',
      caption: 'Spotify / External track sample.',
    },
  },
] satisfies {provider: string; block: NonNullable<Work['content']>[number]}[];

export const fallbackEmbed = [
  {
    blockType: 'embed',
    url: 'https://example.com/project',
    caption: 'Project website / unsupported providers appear as links.',
  },
] satisfies NonNullable<Work['content']>;

export const timedEvent = {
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

export const allDayEvent = {
  id: 2,
  ...dates,
  title: 'Open studio',
  slug: 'sample-open-studio',
  timingMode: 'allDay',
  startsOn: '2026-11-21',
  endsOn: '2026-11-22',
  venue: 'Sample gallery',
  description: sampleText,
} satisfies Event;

export const sampleWork = {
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

export const samplePost = {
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

export const samplePage = {
  id: 1,
  ...dates,
  title: 'About the studio',
  slug: 'sample-about-the-studio',
  summary: 'An example of a general content page.',
  schemaType: 'AboutPage',
  content: [{blockType: 'text', text: sampleText}],
} satisfies Page;

export const mediaBlocks = [
  {blockType: 'text', text: sampleText},
  {
    blockType: 'media',
    media: sampleImage,
    caption: 'Shape and field / Image block with caption.',
  },
  {
    blockType: 'media',
    media: sampleVideo,
    aspectRatio: '4:5',
    caption:
      'Motion study / A silent three-second local video. Press play to preview.',
  },
] satisfies NonNullable<Work['content']>;
