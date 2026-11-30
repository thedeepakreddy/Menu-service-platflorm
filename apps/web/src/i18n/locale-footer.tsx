import { parseWebEnv } from '../env';
import { LocaleSwitcher } from './locale-switcher';

/** The switch's CSRF check needs a public origin; without it no language control is shown. */
export const localeSwitchAvailable = parseWebEnv(process.env).WEB_PUBLIC_ORIGIN !== undefined;

/**
 * Page footer with the language choice. Rendered only when the switch can work (a public origin is
 * configured for its CSRF check; required in staging and production), so no control is ever
 * shown that would fail.
 */
export function LocaleFooter() {
  if (!localeSwitchAvailable) return null;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <LocaleSwitcher />
      </div>
    </footer>
  );
}
