'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { ChevronIcon, GlobeIcon } from '../customer/icons';
import { useLocale, useMessages } from './client';
import { SUPPORTED_LOCALES } from './messages';
import { LOCALE_SWITCH_PATH } from './switch';

/**
 * The language control in the venue header (redesign, D-052). A native disclosure (`<details>`)
 * holding the same real form as the Phase 3 switch (D-040 O-10): it works without JavaScript, the
 * server answers with a redirect back to the same page, and the choice is session-only. The closed
 * control shows the current language's code; the open one names each language in itself.
 * With JavaScript it also behaves like a menu should: Escape closes it (focus returns to its
 * summary) and a click or tap elsewhere closes it.
 */
export function HeaderLocale() {
  const messages = useMessages();
  const current = useLocale();
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const details = ref.current;
    if (details === null) return;
    const onPointer = (event: PointerEvent) => {
      if (details.open && !details.contains(event.target as Node)) details.open = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && details.open) {
        details.open = false;
        details.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    details.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      details.removeEventListener('keydown', onKey);
    };
  }, []);
  return (
    <details ref={ref} className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full px-2 text-[0.9375rem] font-semibold text-on-inverse [&::-webkit-details-marker]:hidden">
        <GlobeIcon />
        <span className="sr-only">{messages.locale.label}: </span>
        <span lang={current}>{current.toUpperCase()}</span>
        <ChevronIcon className="transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <form
        method="post"
        action={LOCALE_SWITCH_PATH}
        aria-label={messages.locale.change}
        className="absolute top-full right-0 z-30 mt-2 flex min-w-44 flex-col rounded-[var(--radius-panel)] border border-line bg-surface p-1.5 text-ink shadow-[var(--shadow-float)]"
      >
        <input type="hidden" name="return" value={pathname} />
        {SUPPORTED_LOCALES.map((locale) => {
          const isCurrent = locale === current;
          return (
            <button
              key={locale}
              type="submit"
              name="locale"
              value={locale}
              lang={locale}
              aria-pressed={isCurrent}
              className={[
                'flex min-h-11 items-center justify-between rounded-[var(--radius-control)] px-3 text-left text-[0.9375rem] hover:bg-surface-muted',
                isCurrent ? 'font-bold' : 'font-medium text-ink-muted',
              ].join(' ')}
            >
              {messages.locale.names[locale]}
              {isCurrent ? <span aria-hidden="true">✓</span> : null}
            </button>
          );
        })}
      </form>
    </details>
  );
}
