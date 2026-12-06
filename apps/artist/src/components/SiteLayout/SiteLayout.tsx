import type {ReactNode} from 'react';
import type {NavigationItem} from '../../content/navigation';
import {SiteBackground} from './SiteBackground';
import {SiteNavigation} from '../SiteNavigation/SiteNavigation';
import styles from './SiteLayout.module.scss';

export function SiteLayout({
  children,
  className,
  navigationItems,
}: {
  children: ReactNode;
  className: string;
  navigationItems: NavigationItem[];
}) {
  return (
    <html lang="en" className={`SiteLayout ${styles.SiteLayout} ${className}`}>
      <body className="artist-site">
        <SiteBackground />
        <SiteNavigation items={navigationItems} />
        {children}
      </body>
    </html>
  );
}
