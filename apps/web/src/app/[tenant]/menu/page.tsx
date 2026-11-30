import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EmptyState, EmptyStateLink } from '../../../customer/empty-state';
import { MenuArt } from '../../../customer/illustrations';
import { toMenuView } from '../../../customer/menu-view';
import { PublishedMenu } from '../../../customer/published-menu';
import { tabHref } from '../../../customer/tabs';
import { localeSwitchAvailable } from '../../../i18n/locale-footer';
import { getRequestLocale } from '../../../i18n/server';
import { getPublicTenant, getPublishedMenu } from '../../../public/server';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestLocale();
  return { title: messages.nav.menu };
}

/**
 * Menu tab (Phase 5 Runs 1 and 2; Doc 03 §7, §8, §15, §20; D-040 O-4; D-048, D-050, D-051). The
 * tenant is resolved first (as in the layout, one API call per request); only then is its
 * published menu fetched, by the same canonical slug. States:
 * - nothing published: the honest "on its way" state (Phase 3);
 * - a publication without any item: a neutral "nothing listed" state;
 * - a publication: the menu as published, in the visitor's language where the menu has it;
 * - any API or integrity failure throws, so the generic error state is shown, never part of a menu.
 */
export default async function TenantMenuPage({ params }: Props) {
  const { tenant } = await params;
  const resolved = await getPublicTenant(tenant);
  if (resolved.kind !== 'found') notFound();
  const { slug } = resolved.tenant;
  const [{ locale, messages }, published] = await Promise.all([
    getRequestLocale(),
    getPublishedMenu(slug),
  ]);
  const backHome = (
    <EmptyStateLink href={tabHref(slug, 'home')}>{messages.empty.backHome}</EmptyStateLink>
  );
  if (published.kind === 'not-published') {
    return (
      <main id="main" className="mx-auto max-w-5xl px-4 pt-8 pb-12 sm:px-6 md:pt-14">
        <EmptyState
          art={<MenuArt />}
          title={messages.empty.menuTitle}
          body={messages.empty.menuBody}
          action={backHome}
        />
      </main>
    );
  }
  const view = toMenuView(published.menu, locale);
  if (view.itemCount === 0) {
    return (
      <main id="main" className="mx-auto max-w-5xl px-4 pt-8 pb-12 sm:px-6 md:pt-14">
        <EmptyState
          art={<MenuArt />}
          title={messages.menu.emptyTitle}
          body={messages.menu.emptyBody}
          action={backHome}
        />
      </main>
    );
  }
  return (
    <PublishedMenu
      view={view}
      title={messages.nav.menu}
      messages={messages}
      locale={locale}
      languageSwitch={localeSwitchAvailable}
    />
  );
}
