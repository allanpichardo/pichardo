import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import {SiteLayout} from '../../components/SiteLayout/SiteLayout';
import {resolveHeadTags} from '../../content/head-tags';
import {resolveNavigationItems} from '../../content/navigation';
import {getNavigation, getTracking} from '../../content/queries';
import {bodyFont, headingFont} from '../../styles/fonts';
import '@videojs/react/video/neutral-skin.css';
import '../../styles/main.scss';

export const metadata: Metadata = {title: 'Allan Pichardo'};
export const dynamic = 'force-dynamic';

export default async function Layout({children}: {children: ReactNode}) {
  const [navigation, tracking] = await Promise.all([
    getNavigation(),
    getTracking(),
  ]);
  const navigationItems = resolveNavigationItems(navigation);
  const headTags = resolveHeadTags(tracking);
  return (
    <SiteLayout
      className={`${headingFont.variable} ${bodyFont.variable}`}
      navigationItems={navigationItems}
      headTags={headTags}
    >
      {children}
    </SiteLayout>
  );
}
