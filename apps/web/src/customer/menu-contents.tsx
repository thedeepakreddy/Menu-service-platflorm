'use client';

import { useEffect, useState } from 'react';

import type { NavEntry } from './menu-view';

/**
 * In-page navigation between the menu's sections (Phase 5 Run 2 §3.1; Doc 03 §7, §16).
 *
 * Plain anchor links to the positional section ids, so it works without JavaScript and with any
 * input. JavaScript only marks the section currently being read (`aria-current="location"`,
 * shown by weight and a bar, not colour alone): computed at most once per animation frame from
 * passive scroll, resize and hash events; no polling, no state other than the current id, no
 * network request. It receives only ids and section names the page already shows.
 *
 * Phones show a wrapped list above the menu (menus and categories); from 1024 px it is a sticky
 * side column that also lists subcategories.
 */
export function MenuContents({ label, entries }: { label: string; entries: NavEntry[] }) {
  const [current, setCurrent] = useState<string | undefined>(undefined);

  useEffect(() => {
    const ids = entries.map((e) => e.id);
    let frame = 0;
    const update = () => {
      frame = 0;
      const elements = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
      const viewport = window.innerHeight;
      const atEnd =
        window.scrollY + viewport >= document.documentElement.scrollHeight - 2 &&
        window.scrollY > 0;
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const tops = elements.map((el) => ({ id: el.id, top: el.getBoundingClientRect().top }));
      if (atEnd) {
        // At the end of the page the last sections cannot reach the reading line: prefer the
        // section the visitor jumped to, else the last one in view.
        const target = tops.find((t) => t.id === hash && t.top < viewport);
        setCurrent(target?.id ?? tops.filter((t) => t.top < viewport).at(-1)?.id);
        return;
      }
      // The last section (in reading order) whose top has passed the reading line.
      setCurrent(tops.filter((t) => t.top <= viewport * 0.4).at(-1)?.id);
    };
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('hashchange', schedule);
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('hashchange', schedule);
    };
  }, [entries]);

  return (
    <nav
      aria-label={label}
      className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto"
    >
      <p className="mb-2 text-sm font-semibold text-ink-muted" aria-hidden="true">
        {label}
      </p>
      <ul className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap lg:gap-0.5">
        {entries.map((e) => {
          const isCurrent = e.id === current;
          return (
            <li key={e.id} className={e.level === 3 ? 'hidden lg:block' : undefined}>
              <a
                href={`#${e.id}`}
                lang={e.lang}
                aria-current={isCurrent ? 'location' : undefined}
                className={[
                  'inline-flex min-h-11 max-w-full items-center rounded-control px-3 text-[0.9375rem] wrap-break-word',
                  'border border-line-strong lg:border-0 lg:border-l-2 lg:rounded-none lg:min-h-9',
                  // Menus read as group labels, so weight alone never signals "current".
                  e.level === 1 ? 'text-xs tracking-wide uppercase lg:mt-2' : '',
                  e.level === 3 ? 'lg:pl-6' : '',
                  isCurrent
                    ? 'bg-accent-soft font-semibold text-accent-ink lg:border-accent lg:bg-transparent'
                    : 'text-ink-muted hover:bg-surface-sunken hover:text-ink lg:border-transparent',
                ].join(' ')}
              >
                {e.name}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
