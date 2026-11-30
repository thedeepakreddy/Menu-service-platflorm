import Link from 'next/link';
import { notFound } from 'next/navigation';

import { featuredDishes, homeContent, homeIntro } from '../../customer/home-state';
import type { HomeMenuState } from '../../customer/home-state';
import { ArrowIcon } from '../../customer/icons';
import type { MenuView } from '../../customer/menu-view';
import { NAME_SIZE_CLASS, nameSize } from '../../customer/name-size';
import { priceText } from '../../customer/published-menu';
import { tabHref } from '../../customer/tabs';
import type { Locale, Messages } from '../../i18n/messages';
import { getRequestLocale } from '../../i18n/server';
import { getPublicTenant, getPublishedMenu } from '../../public/server';

/**
 * Tenant home (Phase 3, D-040 O-4, O-5; Phase 5 Run 2, G-420; redesign D-052).
 *
 * A black hero with the venue's name and, when a menu is published, a way straight into it. Below
 * it, only facts the published menu actually holds: how many menus and dishes, its languages, the
 * dishes the venue itself flagged as featured, and an index of its sections. Nothing is invented:
 * no tagline, hours, address, photo, rating or offer exists in the public contract, so none is
 * shown. Menu content comes from the same strict fetch and allowlist as the Menu tab; when the
 * state is unknown, Home shows no menu content at all.
 */
export default async function TenantHome({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  const resolved = await getPublicTenant(tenant);
  if (resolved.kind !== 'found') notFound();
  const { slug, displayName } = resolved.tenant;
  const { locale, messages } = await getRequestLocale();
  const { state, view } = await homeContent(() => getPublishedMenu(slug), locale);
  const menuHref = tabHref(slug, 'menu');
  return (
    <main id="main">
      <section className="on-inverse bg-inverse text-on-inverse">
        <div
          className={[
            'ui-container pt-12 md:pt-20',
            view === undefined ? 'pb-16 md:pb-24' : 'pb-24 md:pb-32',
            'lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-16',
          ].join(' ')}
        >
          <div>
            <h1 className={`ui-display max-w-[16ch] ${NAME_SIZE_CLASS[nameSize(displayName)]}`}>
              {displayName}
            </h1>
            <p className="mt-5 max-w-[44ch] text-[1.125rem] leading-relaxed text-on-inverse-muted">
              {homeIntro(state, messages)}
            </p>
            {state === 'available' ? (
              <p className="mt-8">
                <Link href={menuHref} prefetch={false} className="ui-button-light">
                  {messages.home.viewMenu}
                  <ArrowIcon />
                </Link>
              </p>
            ) : null}
          </div>
          {view === undefined ? null : (
            <MenuIndex view={view} menuHref={menuHref} messages={messages} />
          )}
        </div>
      </section>

      {view === undefined ? null : <Facts view={view} messages={messages} />}

      {view === undefined ? null : (
        <Featured view={view} menuHref={menuHref} messages={messages} locale={locale} />
      )}

      <AlsoHere slug={slug} state={state} messages={messages} />
    </main>
  );
}

/** The menu's sections, on the hero (desktop) or under it (phones): real names, real links. */
function MenuIndex({
  view,
  menuHref,
  messages,
}: {
  view: MenuView;
  menuHref: string;
  messages: Messages;
}) {
  return (
    <nav aria-labelledby="index-heading" className="mt-12 lg:mt-0">
      <h2
        id="index-heading"
        className="text-[0.75rem] font-semibold tracking-[0.1em] text-on-inverse-muted uppercase"
      >
        {messages.home.onTheMenuHeading}
      </h2>
      <div className="mt-3 space-y-5">
        {view.menus.map((menu) => (
          <div key={menu.id}>
            {view.menus.length > 1 ? (
              <p lang={menu.lang} className="font-display text-[1.25rem] font-bold">
                {menu.name}
              </p>
            ) : null}
            <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {menu.categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`${menuHref}#${category.id}`}
                    prefetch={false}
                    lang={category.lang}
                    className="inline-flex min-h-10 items-center border-b border-transparent text-[1rem] font-medium hover:border-on-inverse"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** The floating facts bar: counts and languages straight from the published menu. */
function Facts({ view, messages }: { view: MenuView; messages: Messages }) {
  const facts = [
    { label: messages.home.factMenus, value: String(view.menus.length) },
    { label: messages.home.factDishes, value: String(view.itemCount) },
    {
      label: messages.home.factLanguages,
      value: view.locales.map((l) => messages.locale.names[l]).join(' · '),
    },
  ];
  return (
    <div className="ui-container relative -mt-12 md:-mt-14">
      <dl className="grid divide-y divide-line rounded-[var(--radius-panel)] border border-line bg-surface shadow-[var(--shadow-float)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {facts.map((f) => (
          <div key={f.label} className="px-6 py-5">
            <dt className="ui-eyebrow">{f.label}</dt>
            <dd className="mt-1 font-display text-[1.5rem] leading-tight font-bold wrap-break-word">
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Dishes the venue flagged as featured; each card leads to its section of the menu. */
function Featured({
  view,
  menuHref,
  messages,
  locale,
}: {
  view: MenuView;
  menuHref: string;
  messages: Messages;
  locale: Locale;
}) {
  const dishes = featuredDishes(view);
  if (dishes.length === 0) return null;
  return (
    <section aria-labelledby="featured-heading" className="ui-container mt-16 md:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="featured-heading" className="ui-display text-[2rem] leading-tight md:text-[2.5rem]">
          {messages.home.featuredHeading}
        </h2>
        <Link href={menuHref} prefetch={false} className="ui-link">
          {messages.home.viewMenu}
          <ArrowIcon />
        </Link>
      </div>
      <ul
        className={[
          'mt-6 grid grid-cols-[minmax(0,1fr)] gap-4',
          dishes.length >= 3
            ? 'sm:grid-cols-2 lg:grid-cols-3'
            : dishes.length === 2
              ? 'sm:grid-cols-2'
              : '',
        ].join(' ')}
      >
        {dishes.map(({ item, sectionId }, index) => (
          <li key={index}>
            <Link
              href={`${menuHref}#${sectionId}`}
              prefetch={false}
              className="flex h-full min-h-48 flex-col rounded-[var(--radius-panel)] bg-surface-muted p-6 md:p-8 transition-colors duration-150 ease-standard hover:bg-surface-sunken"
            >
              <span className="flex flex-wrap gap-1.5">
                {item.flags
                  .filter((f) => f !== 'featured')
                  .map((f) => (
                    <span key={f} className="ui-tag bg-surface">
                      {messages.menu.flags[f]}
                    </span>
                  ))}
                {item.available ? null : (
                  <span className="ui-state">{messages.menu.unavailable}</span>
                )}
              </span>
              <span lang={item.lang} className="ui-display mt-3 text-[1.5rem] leading-snug">
                {item.name}
              </span>
              {item.shortDescription === null ? null : (
                <span
                  lang={item.lang}
                  className="mt-2 line-clamp-3 text-[0.9375rem] text-ink-muted"
                >
                  {item.shortDescription}
                </span>
              )}
              <span className="mt-auto pt-5 text-[1rem] font-semibold tabular-nums">
                {priceText(item.price, view, messages, locale)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Menu (when it is not available), Offers and Info: honest state, one link each. */
function AlsoHere({
  slug,
  state,
  messages,
}: {
  slug: string;
  state: HomeMenuState;
  messages: Messages;
}) {
  const entries = [
    ...(state === 'available'
      ? []
      : [
          {
            tab: 'menu' as const,
            status: state === 'not-published' ? messages.empty.menuTitle : messages.home.menuHint,
          },
        ]),
    { tab: 'offers' as const, status: messages.empty.offersTitle },
    { tab: 'info' as const, status: messages.empty.infoTitle },
  ];
  return (
    <section aria-labelledby="more-heading" className="ui-container mt-16 mb-20 md:mt-20">
      <h2 id="more-heading" className="ui-eyebrow">
        {messages.home.moreHeading}
      </h2>
      <ul
        className={`mt-4 grid gap-x-10 gap-y-2 ${entries.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}
      >
        {entries.map(({ tab, status }) => (
          <li key={tab} className="border-t-2 border-ink">
            <Link
              href={tabHref(slug, tab)}
              prefetch={false}
              className="group flex min-h-24 items-start justify-between gap-4 py-5"
            >
              <span>
                <span className="block font-display text-[1.5rem] leading-tight font-bold">
                  {messages.nav[tab]}
                </span>
                <span className="mt-1 block text-[0.9375rem] text-ink-muted">{status}</span>
              </span>
              <span className="mt-1.5 transition-transform duration-150 ease-standard group-hover:translate-x-1">
                <ArrowIcon />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
