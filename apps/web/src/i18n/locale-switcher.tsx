'use client';

import { usePathname } from 'next/navigation';

import { useLocale, useMessages } from './client';
import { SUPPORTED_LOCALES } from './messages';
import type { Locale } from './messages';
import { LOCALE_SWITCH_PATH } from './switch';

/**
 * Language choice (Phase 3; D-040 O-2, O-10). A real form, so it works before (and without)
 * JavaScript; the server answers with a redirect back to the same page. Each language is named in
 * its own language and marked with its `lang`, so screen readers pronounce it correctly.
 *
 * Phase 5 Run 2 (D-051): the menu page uses the same anonymous, session-only choice, offering
 * only the languages its published menu contains (`locales`) under its own labels.
 */
export function LocaleSwitcher({
  locales = SUPPORTED_LOCALES,
  label,
  changeLabel,
}: {
  locales?: readonly Locale[];
  label?: string;
  changeLabel?: string;
} = {}) {
  const messages = useMessages();
  const current = useLocale();
  const pathname = usePathname();
  return (
    <form
      method="post"
      action={LOCALE_SWITCH_PATH}
      aria-label={changeLabel ?? messages.locale.change}
      className="flex flex-wrap items-center gap-x-4 gap-y-1"
    >
      <input type="hidden" name="return" value={pathname} />
      <span className="ui-eyebrow">{label ?? messages.locale.label}</span>
      <span className="flex gap-1">
        {locales.map((locale) => {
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
                'min-h-11 border-b-2 px-2 text-[0.9375rem]',
                isCurrent
                  ? 'border-ink font-bold text-ink'
                  : 'border-transparent font-medium text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {messages.locale.names[locale]}
            </button>
          );
        })}
      </span>
    </form>
  );
}
