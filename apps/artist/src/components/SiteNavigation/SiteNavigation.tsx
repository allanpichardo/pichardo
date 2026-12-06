'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useCallback, useEffect, useId, useRef, useState} from 'react';
import type {KeyboardEvent} from 'react';
import type {NavigationItem} from '../../content/navigation';
import styles from './SiteNavigation.module.scss';

const focusableSelector =
  'button, a[href], input, select, textarea, [tabindex]';

export function SiteNavigation({
  items,
  brandName = 'Allan Pichardo',
}: {
  items: NavigationItem[];
  brandName?: string;
}) {
  const pathname = usePathname();
  const drawerId = useId();
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const open = openPathname !== null && openPathname === pathname;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef(false);

  const openMenu = useCallback(() => {
    restoreFocusRef.current = false;
    setOpenPathname(pathname);
  }, [pathname]);

  const closeMenu = useCallback((restoreFocus: boolean) => {
    restoreFocusRef.current = restoreFocus;
    setOpenPathname(null);
  }, []);

  useEffect(() => {
    if (!open) return;

    const trigger = triggerRef.current;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus({preventScroll: true});

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      closeMenu(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.documentElement.style.overflow = previousOverflow;
      if (restoreFocusRef.current) {
        restoreFocusRef.current = false;
        if (trigger?.isConnected) {
          trigger.focus({preventScroll: true});
        }
      }
    };
  }, [open, closeMenu]);

  function handleDrawerKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const drawer = drawerRef.current;
    if (!drawer) return;

    const controls = Array.from(
      drawer.querySelectorAll<HTMLElement>(focusableSelector),
    ).filter(
      (element) =>
        element.tabIndex >= 0 &&
        !element.matches(':disabled') &&
        element.getClientRects().length > 0,
    );

    const first = controls[0];
    const last = controls.at(-1);
    const destination =
      event.shiftKey && event.target === first
        ? last
        : !event.shiftKey && event.target === last
          ? first
          : undefined;
    if (destination) {
      event.preventDefault();
      destination.focus();
    }
  }

  return (
    <header className={`SiteNavigation ${styles.SiteNavigation}`}>
      <div className={`${styles.bar} u-container`}>
        <Link className={styles.brand} href="/">
          {brandName}
        </Link>
        <button
          ref={triggerRef}
          className={styles.menuButton}
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={open}
          aria-controls={drawerId}
          onClick={openMenu}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
            aria-hidden="true"
            focusable="false"
          >
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      </div>

      <div
        className={`${styles.backdrop} ${open ? styles.open : ''}`}
        data-navigation-backdrop=""
        aria-hidden="true"
        onClick={() => closeMenu(true)}
      />

      <div
        id={drawerId}
        ref={drawerRef}
        className={`${styles.drawer} ${open ? styles.open : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={handleDrawerKeyDown}
      >
        <div className={styles.drawerHeader}>
          <button
            ref={closeButtonRef}
            className={styles.closeButton}
            type="button"
            aria-label="Close navigation menu"
            onClick={() => closeMenu(true)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="square"
              aria-hidden="true"
              focusable="false"
            >
              <line x1="5" y1="5" x2="19" y2="19" />
              <line x1="19" y1="5" x2="5" y2="19" />
            </svg>
          </button>
        </div>

        <nav className={styles.menu} aria-label="Main navigation">
          <ul>
            {items.map((item) => {
              const isCurrent = !item.external && pathname === item.href;
              return (
                <li key={item.id}>
                  {item.external || item.newTab ? (
                    <a
                      href={item.href}
                      target={item.newTab ? '_blank' : undefined}
                      rel={item.newTab ? 'noopener noreferrer' : undefined}
                      onClick={() => closeMenu(false)}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? 'page' : undefined}
                      onClick={() => closeMenu(false)}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
