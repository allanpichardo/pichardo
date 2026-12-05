import type {ReactNode} from 'react';
import {SiteNavigation} from '../SiteNavigation/SiteNavigation';
import styles from './SiteLayout.module.scss';

export function SiteLayout({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <html lang="en" className={`SiteLayout ${styles.SiteLayout} ${className}`}>
      <body className="artist-site">
        <SiteNavigation />
        {children}
      </body>
    </html>
  );
}
