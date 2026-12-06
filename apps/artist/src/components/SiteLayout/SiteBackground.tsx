'use client';

import {usePathname} from 'next/navigation';
import {CPPN} from '../CPPN/CPPN';

export function isMonochromeBackgroundPath(pathname: string | null): boolean {
  return pathname !== '/';
}

export function SiteBackground() {
  const pathname = usePathname();
  return (
    <CPPN
      config={{color: {monochrome: isMonochromeBackgroundPath(pathname)}}}
    />
  );
}
