import {describe, expect, it} from 'vitest';
import {
  parseHeadHTML,
  resolveHeadTags,
  validateHeadHTML,
  validateRequiredHeadHTML,
} from './head-tags';

describe('head HTML snippet parsing and validation', () => {
  it('parses multi-tag analytics snippets with comments, external scripts, and inline JavaScript', () => {
    const snippet = `
      <!-- Google tag (gtag.js) -->
      <script async src="https://www.googletagmanager.com/gtag/js?id=G-TEST123&amp;l=dataLayer"></script>
      <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        if (1 < 2 && 3 > 1) {
          gtag('js', new Date());
          gtag('config', 'G-TEST123');
        }
      </script>
    `;

    const result = parseHeadHTML(snippet);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.elements).toHaveLength(2);
    expect(result.elements[0]).toEqual({
      tag: 'script',
      props: {
        async: true,
        src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST123&l=dataLayer',
      },
    });
    expect(result.elements[1]?.tag).toBe('script');
    expect(result.elements[1]?.content).toContain(
      "gtag('config', 'G-TEST123')",
    );
    expect(result.elements[1]?.content).toContain('if (1 < 2 && 3 > 1)');
  });

  it('parses void head tags, data attributes, boolean attributes, styles, and noscript pixels', () => {
    const snippet = `
      <meta name="google-site-verification" content="abc&#39;123" />
      <link rel="preconnect" href="https://analytics.example.com" crossorigin>
      <script defer nomodule data-domain="allanpichardo.com" referrerpolicy="strict-origin-when-cross-origin" src="https://plausible.io/js/script.js"></script>
      <style media="all">.badge { display: none; }</style>
      <noscript><img height="1" width="1" style="display:none" src="https://example.com/pixel?a=1&b=2" /></noscript>
      <base href="https://allanpichardo.com/" target="_blank">
    `;

    const result = parseHeadHTML(snippet);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.elements).toEqual([
      {
        tag: 'meta',
        props: {name: 'google-site-verification', content: "abc'123"},
      },
      {
        tag: 'link',
        props: {
          rel: 'preconnect',
          href: 'https://analytics.example.com',
          crossOrigin: '',
        },
      },
      {
        tag: 'script',
        props: {
          defer: true,
          noModule: true,
          'data-domain': 'allanpichardo.com',
          referrerPolicy: 'strict-origin-when-cross-origin',
          src: 'https://plausible.io/js/script.js',
        },
      },
      {
        tag: 'style',
        props: {media: 'all'},
        content: '.badge { display: none; }',
      },
      {
        tag: 'noscript',
        props: {},
        content:
          '<img height="1" width="1" style="display:none" src="https://example.com/pixel?a=1&b=2" />',
      },
      {
        tag: 'base',
        props: {href: 'https://allanpichardo.com/', target: '_blank'},
      },
    ]);
  });

  it('rejects non-head tags, bare text, self-closing scripts, unclosed tags, and inline event attributes', () => {
    const invalidSnippets = [
      'console.log("missing script wrapper")',
      '<div>not allowed in head</div>',
      '<title>Duplicate title</title>',
      '<script src="https://example.com/a.js" />',
      '<script>window.x = 1;',
      '<!-- unclosed comment',
      '<meta name="x" content="unclosed>',
      '</script>',
      '<link rel="stylesheet" href="https://example.com/a.css" onload="this.media=\'all\'">',
      '<meta name="x" style="color:red">',
    ];

    for (const snippet of invalidSnippets) {
      expect(parseHeadHTML(snippet).ok, snippet).toBe(false);
      expect(typeof validateRequiredHeadHTML(snippet), snippet).toBe('string');
    }

    expect(validateHeadHTML('')).toBe(true);
    expect(validateHeadHTML(null)).toBe(true);
    expect(typeof validateRequiredHeadHTML('')).toBe('string');
    expect(typeof validateRequiredHeadHTML('<!-- comment only -->')).toBe(
      'string',
    );
  });

  it('resolves only enabled and valid tracking entries in order with stable ids', () => {
    const elements = resolveHeadTags({
      tags: [
        {
          id: 'ga',
          name: 'Google Analytics',
          enabled: true,
          code: '<script async src="https://example.com/ga.js"></script><script>window.__ga = true;</script>',
        },
        {
          id: 'disabled',
          name: 'Disabled pixel',
          enabled: false,
          code: '<meta name="disabled" content="1">',
        },
        {
          id: 'invalid',
          name: 'Broken',
          enabled: true,
          code: '<div>broken</div>',
        },
        {
          id: 'verify',
          name: 'Verification',
          code: '<meta name="verification" content="ok">',
        },
      ],
    });

    expect(elements).toEqual([
      {
        id: 'ga-0',
        tag: 'script',
        props: {async: true, src: 'https://example.com/ga.js'},
      },
      {
        id: 'ga-1',
        tag: 'script',
        props: {},
        content: 'window.__ga = true;',
      },
      {
        id: 'verify-0',
        tag: 'meta',
        props: {name: 'verification', content: 'ok'},
      },
    ]);
    expect(resolveHeadTags(null)).toEqual([]);
  });
});
