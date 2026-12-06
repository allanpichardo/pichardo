import type {Metadata} from 'next';
import type {ReactNode} from 'react';
import {SiteLayout} from '../../components/SiteLayout/SiteLayout';
import {resolveNavigationItems} from '../../content/navigation';
import {getNavigation} from '../../content/queries';
import {bodyFont, headingFont} from '../../styles/fonts';
import '@videojs/react/video/neutral-skin.css';
import '../../styles/main.scss';

export const metadata: Metadata = {title: 'Allan Pichardo'};
export const dynamic = 'force-dynamic';

export default async function Layout({children}: {children: ReactNode}) {
  const navigationItems = resolveNavigationItems(await getNavigation());
  return (
    <SiteLayout
      className={`${headingFont.variable} ${bodyFont.variable}`}
      navigationItems={navigationItems}
    >
      {children}
    </SiteLayout>
  );
}
