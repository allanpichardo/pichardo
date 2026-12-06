import {describe, expect, it} from 'vitest';
import {
  defaultNavigationItems,
  resolveNavigationItems,
  validateNavigationTarget,
  validateRequiredNavigationTarget,
} from './navigation';

describe('validateNavigationTarget', () => {
  it('accepts valid site paths and HTTP(S) URLs', () => {
    expect(validateNavigationTarget('/')).toBe(true);
    expect(validateNavigationTarget('/blog')).toBe(true);
    expect(validateNavigationTarget('/work/light-piece?view=full#top')).toBe(
      true,
    );
    expect(validateNavigationTarget('https://example.com/about')).toBe(true);
    expect(validateNavigationTarget('http://localhost:3001')).toBe(true);
    expect(validateNavigationTarget('')).toBe(true);
  });

  it('rejects unsafe, protocol-relative, credentialed, or malformed targets', () => {
    expect(validateNavigationTarget('//evil.example')).not.toBe(true);
    expect(validateNavigationTarget('javascript:alert(1)')).not.toBe(true);
    expect(validateNavigationTarget('mailto:test@example.com')).not.toBe(true);
    expect(validateNavigationTarget('blog')).not.toBe(true);
    expect(validateNavigationTarget('/has spaces')).not.toBe(true);
    expect(validateNavigationTarget('/bad\\path')).not.toBe(true);
    expect(
      validateNavigationTarget('https://user:pass@example.com/private'),
    ).not.toBe(true);
    expect(validateRequiredNavigationTarget('')).not.toBe(true);
    expect(validateRequiredNavigationTarget('   ')).not.toBe(true);
  });
});

describe('resolveNavigationItems', () => {
  it('falls back to default items when navigation is empty or missing', () => {
    expect(resolveNavigationItems(undefined)).toEqual(defaultNavigationItems);
    expect(resolveNavigationItems(null)).toEqual(defaultNavigationItems);
    expect(resolveNavigationItems({items: []})).toEqual(defaultNavigationItems);
  });

  it('resolves path, external URL, and published CMS references in order', () => {
    expect(
      resolveNavigationItems({
        items: [
          {
            id: '1',
            label: 'Home',
            linkType: 'path',
            url: '/',
            newTab: false,
          },
          {
            id: '2',
            label: 'About',
            linkType: 'reference',
            reference: {
              relationTo: 'pages',
              value: {slug: 'about', _status: 'published'},
            },
            newTab: false,
          },
          {
            id: '3',
            label: 'Featured Work',
            linkType: 'reference',
            reference: {
              relationTo: 'works',
              value: {slug: 'sound-sculpture', _status: 'published'},
            },
          },
          {
            id: '4',
            label: 'Opening',
            linkType: 'reference',
            reference: {
              relationTo: 'events',
              value: {slug: 'autumn-show', _status: 'published'},
            },
          },
          {
            id: '5',
            label: 'Essay',
            linkType: 'reference',
            reference: {
              relationTo: 'posts',
              value: {slug: 'field-notes', _status: 'published'},
            },
          },
          {
            id: '6',
            label: 'Instagram',
            linkType: 'path',
            url: 'https://instagram.com/example',
            newTab: true,
          },
        ],
      }),
    ).toEqual([
      {id: '1', label: 'Home', href: '/', external: false, newTab: false},
      {id: '2', label: 'About', href: '/about', external: false, newTab: false},
      {
        id: '3',
        label: 'Featured Work',
        href: '/work/sound-sculpture',
        external: false,
        newTab: false,
      },
      {
        id: '4',
        label: 'Opening',
        href: '/events/autumn-show',
        external: false,
        newTab: false,
      },
      {
        id: '5',
        label: 'Essay',
        href: '/blog/field-notes',
        external: false,
        newTab: false,
      },
      {
        id: '6',
        label: 'Instagram',
        href: 'https://instagram.com/example',
        external: true,
        newTab: true,
      },
    ]);
  });

  it('omits unresolved references, drafts, and unsafe URLs', () => {
    expect(
      resolveNavigationItems({
        items: [
          {
            id: 'draft',
            label: 'Draft page',
            linkType: 'reference',
            reference: {
              relationTo: 'pages',
              value: {slug: 'secret', _status: 'draft'},
            },
          },
          {
            id: 'id-only',
            label: 'Unpopulated',
            linkType: 'reference',
            reference: {relationTo: 'pages', value: 42},
          },
          {
            id: 'unsafe',
            label: 'Unsafe',
            linkType: 'path',
            url: 'javascript:alert(1)',
          },
          {
            id: 'valid',
            label: 'Blog',
            linkType: 'path',
            url: '/blog',
          },
        ],
      }),
    ).toEqual([
      {
        id: 'valid',
        label: 'Blog',
        href: '/blog',
        external: false,
        newTab: false,
      },
    ]);
  });
});
