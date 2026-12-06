import {expect, test} from '@playwright/test';
import type {Navigation, Page} from '../../apps/artist/src/payload-types';

const artist = process.env.ARTIST_URL ?? 'http://127.0.0.1:3000';

test('site navigation bar is static, transparent, and lays out brand left and menu button right', async ({
  page,
}) => {
  for (const route of ['/', '/styleguide']) {
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto(`${artist}${route}`, {waitUntil: 'domcontentloaded'});

    const header = page.locator('header.SiteNavigation');
    await expect(header).toBeVisible();

    const brand = header.getByRole('link', {name: 'Allan Pichardo'});
    const trigger = header.getByRole('button', {name: 'Open navigation menu'});
    await expect(brand).toBeVisible();
    await expect(trigger).toBeVisible();

    const layout = await header.evaluate((element) => {
      const style = getComputedStyle(element);
      const brandEl = element.querySelector('a');
      const buttonEl = element.querySelector('button');
      if (!brandEl || !buttonEl) throw new Error('Missing navigation controls');
      const brandBox = brandEl.getBoundingClientRect();
      const buttonBox = buttonEl.getBoundingClientRect();
      return {
        position: style.position,
        backgroundColor: style.backgroundColor,
        brandLeft: brandBox.left,
        brandRight: brandBox.right,
        buttonLeft: buttonBox.left,
        buttonRight: buttonBox.right,
      };
    });

    expect(layout.position).toBe('static');
    expect(layout.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(layout.brandRight).toBeLessThan(layout.buttonLeft);
  }
});

test('slide-in menu covers full width on mobile and half width with dimmed backdrop on desktop', async ({
  page,
}) => {
  // Mobile viewport
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(`${artist}/styleguide`, {waitUntil: 'domcontentloaded'});

  const trigger = page.getByRole('button', {name: 'Open navigation menu'});
  await trigger.click();

  const drawer = page.getByRole('dialog', {name: 'Site navigation'});
  await expect(drawer).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await expect
    .poll(async () =>
      drawer.evaluate((element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return {
          left: Math.round(box.left),
          width: Math.round(box.width),
          right: Math.round(box.right),
          backgroundColor: style.backgroundColor,
          color: style.color,
        };
      }),
    )
    .toEqual({
      left: 0,
      width: 390,
      right: 390,
      backgroundColor: 'rgb(17, 17, 17)',
      color: 'rgb(238, 238, 238)',
    });

  // Escape closes and restores focus to the trigger
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();

  // Desktop viewport
  await page.setViewportSize({width: 1280, height: 800});
  await trigger.click();
  await expect(drawer).toBeVisible();

  await expect
    .poll(async () =>
      drawer.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return {
          left: Math.round(box.left),
          width: Math.round(box.width),
          right: Math.round(box.right),
        };
      }),
    )
    .toEqual({left: 640, width: 640, right: 1280});

  // Backdrop dims the left half and closes the menu when clicked
  const backdrop = page.locator('[data-navigation-backdrop]');
  const backdropBg = await backdrop.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  expect(backdropBg).not.toBe('rgba(0, 0, 0, 0)');

  await page.mouse.click(200, 400);
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('CMS Navigation global controls menu links and hides draft references', async ({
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

  const originalNav: Navigation = await (
    await admin.get('/api/globals/navigation?depth=0')
  ).json();
  const suffix = crypto.randomUUID().slice(0, 8);
  const createdPages: number[] = [];

  try {
    const publishedRes = await admin.post('/api/pages', {
      data: {
        title: `About ${suffix}`,
        slug: `about-${suffix}`,
        schemaType: 'AboutPage',
        _status: 'published',
      },
    });
    expect(publishedRes.ok(), await publishedRes.text()).toBe(true);
    const publishedPage: Page = (await publishedRes.json()).doc;
    createdPages.push(publishedPage.id);

    const draftRes = await admin.post('/api/pages?draft=true', {
      data: {
        title: `Hidden ${suffix}`,
        slug: `hidden-${suffix}`,
        schemaType: 'WebPage',
      },
    });
    expect(draftRes.ok(), await draftRes.text()).toBe(true);
    const draftPage: Page = (await draftRes.json()).doc;
    createdPages.push(draftPage.id);

    const updateNav = await admin.post('/api/globals/navigation', {
      data: {
        items: [
          {label: 'Journal', linkType: 'path', url: '/blog', newTab: false},
          {
            label: `About ${suffix}`,
            linkType: 'reference',
            reference: {relationTo: 'pages', value: publishedPage.id},
            newTab: false,
          },
          {
            label: `Draft ${suffix}`,
            linkType: 'reference',
            reference: {relationTo: 'pages', value: draftPage.id},
            newTab: false,
          },
        ],
      },
    });
    expect(updateNav.ok(), await updateNav.text()).toBe(true);

    await page.setViewportSize({width: 1280, height: 800});
    await page.goto(artist, {waitUntil: 'domcontentloaded'});
    const canvas = page.getByRole('img', {
      name: /compositional pattern producing network/,
    });
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    await expect(canvas).toHaveAttribute('data-monochrome', 'false');
    await page.getByRole('button', {name: 'Open navigation menu'}).click();

    const nav = page.getByRole('navigation', {name: 'Main navigation'});
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', {name: 'Journal'})).toHaveAttribute(
      'href',
      '/blog',
    );
    await expect(
      nav.getByRole('link', {name: `About ${suffix}`}),
    ).toHaveAttribute('href', `/about-${suffix}`);
    await expect(nav.getByRole('link', {name: `Draft ${suffix}`})).toHaveCount(
      0,
    );

    // Clicking a link navigates and closes the drawer
    await nav.getByRole('link', {name: `About ${suffix}`}).click();
    await expect(page).toHaveURL(`${artist}/about-${suffix}`);
    await expect(
      page.getByRole('dialog', {name: 'Site navigation'}),
    ).toBeHidden();
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    await expect(canvas).toHaveAttribute('data-monochrome', 'true');
  } finally {
    await admin.post('/api/globals/navigation', {
      data: {items: originalNav.items ?? []},
    });
    for (const id of createdPages) {
      await admin.delete(`/api/pages/${id}`);
    }
    await admin.dispose();
  }
});
