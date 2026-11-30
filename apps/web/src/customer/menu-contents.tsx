'use client';

import { useEffect, useRef, useState } from 'react';

import type { NavEntry } from './menu-view';

/**
 * In-page navigation between the menu's sections (Phase 5 Run 2 §3.1; redesign D-052): a sticky
 * strip of chips under the page title, scrolling sideways when there are many.
 *
 * - Plain anchor links to the positional section ids, so it works without JavaScript and with any
 *   input. Categories are chips; with several menus, each menu's name leads its group.
 *   Subcategories are not chips (they are headings in the content), but while one is being read
 *   its category is marked.
 * - JavaScript only marks the section being read (`aria-current="location"`, a filled black chip:
 *   shape and fill, not colour), at most once per animation frame from passive scroll, resize and
 *   hash events, and keeps the marked chip in view inside the strip (horizontal scrolling of the
 *   strip only, never of the page). No request, no other state.
 * - The strip is sticky only when the viewport is tall enough (not at high zoom on short screens).
 */
export function MenuContents({ label, entries }: { label: string; entries: NavEntry[] }) {
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const strip = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ids = entries.map((e) => e.id);
    // The deepest chip containing the section (a subcategory marks its category, not its menu).
    const chipFor = (id: string | undefined) =>
      id === undefined
        ? undefined
        : entries
            .filter((e) => e.level !== 3 && (id === e.id || id.startsWith(`${e.id}-`)))
            .sort((a, b) => b.id.length - a.id.length)[0]?.id;
    let frame = 0;
    const update = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const atEnd =
        window.scrollY + viewport >= document.documentElement.scrollHeight - 2 &&
        window.scrollY > 0;
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const tops = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null)
        .map((el) => ({ id: el.id, top: el.getBoundingClientRect().top }));
      let reading: string | undefined;
      if (atEnd) {
        // At the end of the page the last sections cannot reach the reading line: prefer the
        // section the visitor jumped to, else the last one in view.
        reading =
          tops.find((t) => t.id === hash && t.top < viewport)?.id ??
          tops.filter((t) => t.top < viewport).at(-1)?.id;
      } else {
        // The last section (in reading order) whose top has passed the reading line.
        // Before any has, the first category is the one about to be read.
        reading =
          tops.filter((t) => t.top <= viewport * 0.3).at(-1)?.id ??
          entries.find((e) => e.level === 2)?.id;
      }
      setCurrent(chipFor(reading));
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

  // Keep the marked chip visible inside the strip (sideways only; the page never moves).
  useEffect(() => {
    const list = strip.current;
    if (list === null || current === undefined) return;
    const link = list.querySelector<HTMLElement>(`a[href="#${CSS.escape(current)}"]`);
    if (link === null) return;
    const left = link.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + link.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: Math.max(0, left - 16) });
    }
  }, [current]);

  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-20 mt-8 border-b border-line bg-surface [@media(max-height:30rem)]:static"
    >
      <ul
        ref={strip}
        className="ui-container flex [scrollbar-width:none] items-center gap-2 overflow-x-auto py-3"
      >
        {entries
          .filter((e) => e.level !== 3)
          .map((e) => {
            const isCurrent = e.id === current;
            return (
              <li key={e.id} className="shrink-0">
                <a
                  href={`#${e.id}`}
                  lang={e.lang}
                  aria-current={isCurrent ? 'location' : undefined}
                  className={e.level === 1 ? 'chip-group' : isCurrent ? 'chip-current' : 'chip'}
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
