'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useMessages } from '../i18n/client';
import { PendingIndicator } from './pending-indicator';
import { TABS, activeTab, tabHref } from './tabs';

/**
 * The customer navigation (Phase 3, D-040 O-4; redesign D-052). One `<nav>` landmark in the black
 * header: the four tabs as words, no icons. A full-width row under the venue name on phones,
 * inline from 768 px. The current tab is marked with `aria-current="page"` and, visually, by weight
 * and a white underline (shape, not colour). Prefetching is off: every tab page is dynamic and asks
 * the API, so speculative requests would only spend the visitor's rate-limit budget.
 */
export function TabNav({ slug }: { slug: string }) {
  const messages = useMessages();
  const current = activeTab(slug, usePathname());
  return (
    <nav
      aria-label={messages.nav.label}
      className="order-last w-full md:order-none md:w-auto md:shrink-0"
    >
      <ul className="grid grid-cols-4 md:flex md:gap-3">
        {TABS.map((tab) => {
          const isCurrent = tab === current;
          return (
            <li key={tab}>
              <Link
                href={tabHref(slug, tab)}
                prefetch={false}
                aria-current={isCurrent ? 'page' : undefined}
                className={[
                  'relative flex min-h-12 items-center justify-center px-2 text-[0.9375rem] focus-visible:-outline-offset-3 md:min-h-16 md:px-2',
                  isCurrent
                    ? 'font-bold text-on-inverse'
                    : 'font-medium text-on-inverse-muted hover:text-on-inverse',
                ].join(' ')}
              >
                <span
                  className={[
                    'border-b-2 pb-0.5 transition-colors duration-200 ease-standard',
                    isCurrent ? 'border-on-inverse' : 'border-transparent',
                  ].join(' ')}
                >
                  {messages.nav[tab]}
                </span>
                <PendingIndicator />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
