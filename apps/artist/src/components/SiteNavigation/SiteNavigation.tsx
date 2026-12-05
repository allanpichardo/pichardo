'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';

export function SiteNavigation() {
  const pathname = usePathname();

  if (pathname === '/') return null;

  return (
    <nav className="u-container" aria-label="Main navigation">
      <Link href="/">Home</Link> <Link href="/blog">Blog</Link>
    </nav>
  );
}
