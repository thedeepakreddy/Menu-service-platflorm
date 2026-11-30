import { formatMinorPrice } from '../i18n/format';
import type { Locale, Messages } from '../i18n/messages';
import type { ItemView, MenuView, PriceView, SectionView } from './menu-view';

/**
 * The published menu as a structured, read-only list (Phase 5 Run 1; Doc 03 §7, §16; D-040).
 *
 * Server-rendered, with no client state and no interaction beyond the page's own navigation.
 * Structure: the page heading (h1), then one section per menu (h2), category (h3) and
 * second-level category (h4), each labelled by its heading, and items as list entries.
 *
 * - Tenant content is rendered as text only (React escapes it), with the published source
 *   locale as its `lang`; interface strings keep the visitor's locale.
 * - Availability is stated in words, never by colour alone.
 * - Only the fields of the Run 1 view exist here (`menu-view.ts`): no descriptions, flags,
 *   options, images or allergen information (G-401).
 */
type Props = { view: MenuView; title: string; messages: Messages; locale: Locale };

export function PublishedMenu({ view, title, messages, locale }: Props) {
  return (
    // Same container as every other tab (aligned with the header); the reading column is narrower.
    <main id="main" className="mx-auto max-w-5xl px-4 pt-8 pb-12 sm:px-6 md:pt-12">
      <div className="max-w-3xl">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight">{title}</h1>
        {view.menus.map((menu) => (
          <section
            key={menu.id}
            id={menu.id}
            aria-labelledby={`${menu.id}-heading`}
            className="mt-10"
          >
            <h2
              id={`${menu.id}-heading`}
              lang={view.lang}
              className="text-2xl leading-tight font-semibold tracking-tight text-balance wrap-break-word"
            >
              {menu.name}
            </h2>
            {menu.categories.length === 0 ? (
              <EmptyNote text={messages.menu.emptySection} />
            ) : (
              menu.categories.map((category) => (
                <Section
                  key={category.id}
                  section={category}
                  level={3}
                  view={view}
                  messages={messages}
                  locale={locale}
                />
              ))
            )}
          </section>
        ))}
      </div>
    </main>
  );
}

function Section({
  section,
  level,
  view,
  messages,
  locale,
}: {
  section: SectionView;
  level: 3 | 4;
  view: MenuView;
  messages: Messages;
  locale: Locale;
}) {
  const Heading = level === 3 ? 'h3' : 'h4';
  return (
    <section
      id={section.id}
      aria-labelledby={`${section.id}-heading`}
      className={level === 3 ? 'mt-8' : 'mt-6'}
    >
      <Heading
        id={`${section.id}-heading`}
        lang={view.lang}
        className={[
          'leading-snug font-semibold text-balance wrap-break-word',
          level === 3 ? 'text-xl' : 'text-lg text-ink-muted',
        ].join(' ')}
      >
        {section.name}
      </Heading>
      {section.items.length > 0 ? (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card bg-surface-raised px-5 shadow-card">
          {section.items.map((item, index) => (
            <Item
              // Position is the identity: items have no public identifier (G-404).
              key={index}
              item={item}
              view={view}
              messages={messages}
              locale={locale}
            />
          ))}
        </ul>
      ) : section.subsections.length === 0 ? (
        <EmptyNote text={messages.menu.emptySection} />
      ) : null}
      {section.subsections.map((sub) => (
        <Section
          key={sub.id}
          section={sub}
          level={4}
          view={view}
          messages={messages}
          locale={locale}
        />
      ))}
    </section>
  );
}

function Item({
  item,
  view,
  messages,
  locale,
}: {
  item: ItemView;
  view: MenuView;
  messages: Messages;
  locale: Locale;
}) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4">
      <span lang={view.lang} className="min-w-0 font-medium wrap-break-word">
        {item.name}
      </span>
      <span className="text-right text-ink-muted tabular-nums">
        {priceText(item.price, view, messages, locale)}
      </span>
      {item.available ? null : (
        <span className="basis-full">
          <span className="inline-flex items-center rounded-full border border-line-strong px-2.5 py-0.5 text-sm font-medium text-ink-muted">
            {messages.menu.unavailable}
          </span>
        </span>
      )}
    </li>
  );
}

export function priceText(
  price: PriceView,
  view: Pick<MenuView, 'currency'>,
  messages: Messages,
  locale: Locale,
): string {
  if (price.kind === 'on_request') return messages.menu.priceOnRequest;
  const formatted = formatMinorPrice(locale, price.amountMinor, view.currency);
  return price.kind === 'from' ? `${messages.menu.priceFrom} ${formatted}` : formatted;
}

function EmptyNote({ text }: { text: string }) {
  return <p className="mt-3 text-ink-muted">{text}</p>;
}
