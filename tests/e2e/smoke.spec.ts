import {expect, test} from '@playwright/test';
import path from 'node:path';

const artist = process.env.ARTIST_URL ?? 'http://127.0.0.1:3000';
const professional = process.env.PROFESSIONAL_URL ?? 'http://127.0.0.1:3001';

test('artist homepage renders', async ({page, request}) => {
  await page.goto(artist);
  const canvas = page.getByRole('img', {
    name: /compositional pattern producing network/,
  });
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-monochrome', 'false');
  const projects = page.getByRole('region', {name: 'Projects', exact: true});
  await expect(projects).toBeVisible();
  const filterGroup = projects.getByRole('group', {
    name: 'Filter projects',
    exact: true,
  });
  await expect(
    filterGroup.getByRole('button', {name: 'All', pressed: true}),
  ).toBeVisible();
  for (const [label, filter] of [
    ['Work', 'work'],
    ['Events', 'events'],
    ['Writing', 'writing'],
  ] as const) {
    const button = filterGroup.getByRole('button', {
      name: label,
      pressed: false,
    });
    await expect(button).toBeVisible();
    await button.click();
    await expect(page).toHaveURL(`${artist}/?filter=${filter}`);
    await expect(
      filterGroup.getByRole('button', {name: label, pressed: true}),
    ).toBeVisible();
    await expect(
      filterGroup.getByRole('button', {name: 'All', pressed: false}),
    ).toBeVisible();
  }
  await filterGroup.getByRole('button', {name: 'All'}).click();
  await expect(page).toHaveURL(`${artist}/`);
  await expect(
    filterGroup.getByRole('button', {name: 'All', pressed: true}),
  ).toBeVisible();
  await expect(
    page.getByRole('banner').getByRole('link', {name: 'Allan Pichardo'}),
  ).toBeVisible();
  await expect(
    page.getByRole('button', {name: 'Open navigation menu'}),
  ).toBeVisible();

  for (const viewport of [
    {width: 390, height: 844},
    {width: 1280, height: 800},
  ]) {
    await page.setViewportSize(viewport);
    await expect(canvas).toHaveJSProperty('clientWidth', viewport.width);
    await expect(canvas).toHaveJSProperty('clientHeight', viewport.height);
    await expect
      .poll(() =>
        page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
        })),
      )
      .toEqual(
        expect.objectContaining({
          width: viewport.width,
        }),
      );
  }

  for (const [route, filter, label] of [
    ['/blog', 'writing', 'Writing'],
    ['/work', 'work', 'Work'],
    ['/events', 'events', 'Events'],
  ] as const) {
    const redirectResponse = await request.get(`${artist}${route}`, {
      maxRedirects: 0,
    });
    expect(redirectResponse.status()).toBe(308);
    expect(redirectResponse.headers()['location']).toBe(`/?filter=${filter}`);

    await page.goto(`${artist}${route}`);
    await expect(page).toHaveURL(`${artist}/?filter=${filter}`);
    await expect(
      filterGroup.getByRole('button', {name: label, pressed: true}),
    ).toBeVisible();
    await expect(canvas).toHaveAttribute('data-monochrome', 'false');
  }

  await page.goto(`${artist}/styleguide`);
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-monochrome', 'true');

  await page
    .getByRole('banner')
    .getByRole('link', {name: 'Allan Pichardo'})
    .click();
  await expect(page).toHaveURL(`${artist}/`);
  await expect(
    filterGroup.getByRole('button', {name: 'All', pressed: true}),
  ).toBeVisible();
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-monochrome', 'false');
});

test('professional homepage and MDX render', async ({page}) => {
  await page.goto(professional);
  await expect(page.getByRole('heading', {level: 1})).toHaveText(
    'Allan Pichardo',
  );
  await page.goto(`${professional}/mdx-example`);
  await expect(page.getByRole('heading', {name: 'MDX example'})).toBeVisible();
  await expect(
    page.getByText('The value of this JSX expression is 4.'),
  ).toBeVisible();
});

test('health endpoints are healthy and uncached', async ({request}) => {
  for (const origin of [artist, professional]) {
    const response = await request.get(`${origin}/health`);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(await response.json()).toEqual({status: 'ok'});
  }
});

test('Payload login, image upload, variants, and public retrieval work', async ({
  page,
  playwright,
}) => {
  await page.goto(`${artist}/admin/login`);
  await page.getByLabel(/email/i).fill(process.env.ADMIN_EMAIL ?? '');
  await page.getByLabel(/^password/i).fill(process.env.ADMIN_PASSWORD ?? '');
  await page.getByRole('button', {name: 'Login', exact: true}).click();
  await expect(page).toHaveURL(`${artist}/admin`);
  await page.goto(`${artist}/admin/collections/media/create`);
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(path.resolve('tests/fixtures/media.png'));
  await page.getByLabel(/^alt/i).fill('Browser smoke test image');
  await page.getByRole('button', {name: /^save$/i}).click();
  await expect(page).toHaveURL(/\/admin\/collections\/media\/\d+$/);
  const id = new URL(page.url()).pathname.split('/').at(-1);
  expect(id).toBeTruthy();
  const anonymous = await playwright.request.newContext();
  try {
    await expect
      .poll(
        async () => {
          const response = await anonymous.get(`${artist}/api/media/${id}`);
          return response.ok()
            ? (await response.json()).processingStatus
            : 'pending';
        },
        {timeout: 120000},
      )
      .toBe('ready');
    const metadata = await anonymous.get(`${artist}/api/media/${id}`);
    expect(metadata.ok()).toBe(true);
    const media = await metadata.json();
    for (const descriptor of [
      media,
      media.sizes.small,
      media.sizes.medium,
      media.sizes.large,
    ]) {
      const response = await anonymous.get(descriptor.url);
      expect(response.ok()).toBe(true);
      expect(response.headers()['content-type']).toContain(descriptor.mimeType);
      expect(response.headers()['cache-control']).toContain('public');
      expect(response.headers()['cache-control']).toContain('max-age=3600');
    }
    await page
      .getByRole('button', {name: 'Reprocess media', exact: true})
      .click();
    await expect(
      page.getByText('Processing queued. Reload to see the latest status.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect
      .poll(
        async () => {
          const response = await anonymous.get(`${artist}/api/media/${id}`);
          if (!response.ok()) return false;
          const current = await response.json();
          return (
            current.processingStatus === 'ready' &&
            current.filename !== media.filename
          );
        },
        {timeout: 120000},
      )
      .toBe(true);
    const reprocessed = await (
      await anonymous.get(`${artist}/api/media/${id}`)
    ).json();
    expect((await anonymous.get(reprocessed.url)).ok()).toBe(true);
    expect((await anonymous.delete(`${artist}/api/media/${id}`)).status()).toBe(
      403,
    );
    expect((await anonymous.get(`${artist}/api/users`)).status()).toBe(403);
  } finally {
    const deleted = await page.request.delete(`${artist}/api/media/${id}`, {
      headers: {Origin: artist},
    });
    expect(deleted.ok()).toBe(true);
    await anonymous.dispose();
  }
});
