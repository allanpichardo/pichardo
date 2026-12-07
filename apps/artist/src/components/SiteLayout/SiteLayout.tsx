import type {ReactNode} from 'react';
import type {HeadTagElement} from '../../content/head-tags';
import type {NavigationItem} from '../../content/navigation';
import {HeadTags} from '../HeadTags/HeadTags';
import {SiteBackground} from './SiteBackground';
import {SiteNavigation} from '../SiteNavigation/SiteNavigation';
import styles from './SiteLayout.module.scss';

export function SiteLayout({
  children,
  className,
  navigationItems,
  headTags = [],
}: {
  children?: ReactNode;
  className: string;
  navigationItems: NavigationItem[];
  headTags?: HeadTagElement[];
}) {
  return (
    <html lang="en" className={`SiteLayout ${styles.SiteLayout} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-head-element -- App Router root layout renders CMS tracking snippets directly in <head>. */}
      <head>
        <HeadTags elements={headTags} />
      </head>
      <body className="artist-site">
        <SiteBackground />
        <SiteNavigation items={navigationItems} />
        {children}
      </body>
    </html>
  );
}
