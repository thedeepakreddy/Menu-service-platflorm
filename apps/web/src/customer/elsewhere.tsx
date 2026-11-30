import type { Messages } from '../i18n/messages';
import { ElsewhereLinks } from './empty-state';
import { otherTabs, tabHref } from './tabs';
import type { Tab } from './tabs';

/**
 * The "also here" column of a venue's state page: its other content tabs, each with its fixed
 * platform hint. Navigation only: it claims nothing about what those pages hold.
 */
export function elsewhere(slug: string, current: Tab, messages: Messages) {
  const hints: Record<Exclude<Tab, 'home'>, string> = {
    menu: messages.home.menuHint,
    offers: messages.home.offersHint,
    info: messages.home.infoHint,
  };
  const links = otherTabs(current)
    .filter((t): t is Exclude<Tab, 'home'> => t !== 'home')
    .map((t) => ({ href: tabHref(slug, t), label: messages.nav[t], hint: hints[t] }));
  return <ElsewhereLinks heading={messages.home.moreHeading} links={links} />;
}
