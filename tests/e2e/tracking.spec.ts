import {expect, test} from '@playwright/test';
import type {Tracking} from '../../apps/artist/src/payload-types';

const artist = process.env.ARTIST_URL ?? 'http://127.0.0.1:3000';

test('CMS Tracking global injects enabled HTML and JS snippets into public <head> only', async ({
  page,
  playwright,
}) => {
  const admin = await playwright.request.newContext({
    baseURL: artist,
    extraHTTPHeaders: {Origin: artist},
  });
  const login = await admin.post('/api/users/login', {
    data: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });
  expect(login.ok()).toBe(true);

  const originalTracking: Tracking = await (
    await admin.get('/api/globals/tracking?depth=0')
  ).json();
  const token = crypto.randomUUID().slice(0, 8);
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  try {
    const update = await admin.post('/api/globals/tracking', {
      data: {
        tags: [
          {
            name: 'Analytics test',
            enabled: true,
            code: `<!-- Tracking test -->
<meta name="pichardo-tracking-check" content="${token}">
<script data-tracking-test="${token}">window.__trackingToken = "${token}";</script>`,
          },
          {
            name: 'Disabled test',
            enabled: false,
            code: `<meta name="pichardo-tracking-disabled" content="${token}">`,
          },
        ],
      },
    });
    expect(update.ok(), await update.text()).toBe(true);

    await page.goto(artist, {waitUntil: 'domcontentloaded'});

    const headState = await page.evaluate((expectedToken) => {
      const meta = document.head.querySelector(
        'meta[name="pichardo-tracking-check"]',
      );
      const disabledMeta = document.head.querySelector(
        'meta[name="pichardo-tracking-disabled"]',
      );
      const script = document.head.querySelector(
        `script[data-tracking-test="${expectedToken}"]`,
      );
      return {
        metaContent: meta?.getAttribute('content') ?? null,
        hasDisabledMeta: Boolean(disabledMeta),
        hasHeadScript: Boolean(script),
        scriptExecutedValue: (window as unknown as {__trackingToken?: string})
          .__trackingToken,
        title: document.title,
      };
    }, token);

    expect(headState.metaContent).toBe(token);
    expect(headState.hasDisabledMeta).toBe(false);
    expect(headState.hasHeadScript).toBe(true);
    expect(headState.scriptExecutedValue).toBe(token);
    expect(headState.title).toContain('Allan Pichardo');
    expect(consoleErrors).toEqual([]);

    // Payload admin routes must not inject public tracking snippets
    await page.goto(`${artist}/admin`, {waitUntil: 'domcontentloaded'});
    const adminHasTracking = await page.evaluate(() =>
      Boolean(
        document.head.querySelector('meta[name="pichardo-tracking-check"]'),
      ),
    );
    expect(adminHasTracking).toBe(false);
  } finally {
    await admin.post('/api/globals/tracking', {
      data: {tags: originalTracking.tags ?? []},
    });
    await admin.dispose();
  }
});
