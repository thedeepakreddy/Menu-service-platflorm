import { formatMinorPrice } from '../i18n/format';
import { LocaleSwitcher } from '../i18n/locale-switcher';
import type { Locale, Messages } from '../i18n/messages';
import { MenuContents } from './menu-contents';
import { navEntries } from './menu-view';
import type {
  GroupView,
  ItemView,
  MenuView,
  OptionView,
  PriceView,
  SectionView,
} from './menu-view';

/**
 * The published menu (Phase 5 Run 2; Doc 03 §7, §8, §15, §16; D-050, D-051).
 *
 * Server-rendered and read-only: items are never controls (no selection, cart or order). The only
 * interactive parts are the section links and the menu language choice.
 *
 * - Structure: the page heading (h1), one section per menu (h2), category (h3) and subcategory
 *   (h4), each labelled by its heading; items are list entries.
 * - Tenant text is rendered as text only (React escapes it). Every record carries the `lang` of
 *   the text it is shown in; interface strings keep the visitor's locale.
 * - A record shown in its original language because no translation exists is stated, never hidden:
 *   a page notice, and a mark on the item.
 * - Availability, flags and requirements are words, never colour alone.
 * - Only the fields of the view (`menu-view.ts`) exist here: no image, alt text, allergen or
 *   dietary information (G-401).
 */
type Props = {
  view: MenuView;
  title: string;
  messages: Messages;
  locale: Locale;
  /** Whether the language switch can work here (a public origin is configured). */
  languageSwitch: boolean;
};

export function PublishedMenu({ view, title, messages, locale, languageSwitch }: Props) {
  const entries = navEntries(view);
  const ctx = { view, messages, locale };
  const notice =
    view.contentLocale !== locale
      ? messages.menu.notInLanguage
      : view.untranslatedCount > 0
        ? messages.menu.partlyUntranslated
        : undefined;
  return (
    // Same container as every other tab (aligned with the header).
    <main id="main" className="mx-auto max-w-5xl px-4 pt-8 pb-12 sm:px-6 md:pt-12">
      <div className="max-w-3xl">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight">{title}</h1>
        {languageSwitch && view.locales.length > 1 ? (
          <div className="mt-4">
            <LocaleSwitcher
              locales={view.locales}
              label={messages.menu.languageLabel}
              changeLabel={messages.menu.languageChange}
            />
          </div>
        ) : null}
        {notice === undefined ? null : (
          <p className="mt-4 rounded-control border border-line-strong bg-surface-raised px-4 py-3 text-[0.9375rem] text-ink-muted">
            {notice}
          </p>
        )}
      </div>
      <div
        className={
          entries.length > 0 ? 'lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-10' : ''
        }
      >
        {entries.length > 0 ? (
          <div className="mt-8">
            <MenuContents label={messages.menu.sectionsLabel} entries={entries} />
          </div>
        ) : null}
        <div className="max-w-3xl min-w-0">
          {view.menus.map((menu) => (
            <section
              key={menu.id}
              id={menu.id}
              aria-labelledby={`${menu.id}-heading`}
              className="mt-10 scroll-mt-6"
            >
              <h2
                id={`${menu.id}-heading`}
                lang={menu.lang}
                className="text-2xl leading-tight font-semibold tracking-tight text-balance wrap-break-word"
              >
                {menu.name}
              </h2>
              {menu.categories.length === 0 ? (
                <EmptyNote text={messages.menu.emptySection} />
              ) : (
                menu.categories.map((category) => (
                  <Section key={category.id} section={category} level={3} {...ctx} />
                ))
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

type Ctx = { view: MenuView; messages: Messages; locale: Locale };

function Section({ section, level, ...ctx }: Ctx & { section: SectionView; level: 3 | 4 }) {
  const Heading = level === 3 ? 'h3' : 'h4';
  return (
    <section
      id={section.id}
      aria-labelledby={`${section.id}-heading`}
      className={[level === 3 ? 'mt-8' : 'mt-6', 'scroll-mt-6'].join(' ')}
    >
      <Heading
        id={`${section.id}-heading`}
        lang={section.lang}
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
            // Position is the identity: items have no public identifier (G-404).
            <Item key={index} item={item} {...ctx} />
          ))}
        </ul>
      ) : section.subsections.length === 0 ? (
        <EmptyNote text={ctx.messages.menu.emptySection} />
      ) : null}
      {section.subsections.map((sub) => (
        <Section key={sub.id} section={sub} level={4} {...ctx} />
      ))}
    </section>
  );
}

function Item({ item, view, messages, locale }: Ctx & { item: ItemView }) {
  const badges = [
    ...item.flags.map((f) => ({ key: f, text: messages.menu.flags[f], tone: 'flag' as const })),
    ...(item.available
      ? []
      : [{ key: 'unavailable', text: messages.menu.unavailable, tone: 'status' as const }]),
  ];
  return (
    <li className="menu-item">
      <div className="menu-item-head">
        <p lang={item.lang} className="menu-item-name">
          {item.name}
        </p>
        <p className="menu-price">{priceText(item.price, view, messages, locale)}</p>
      </div>
      {item.translated ? null : <p className="menu-note">{messages.menu.inLanguage[item.lang]}</p>}
      {badges.length > 0 ? (
        <ul className="menu-badges">
          {badges.map((b) => (
            <li key={b.key} className={b.tone === 'flag' ? 'menu-flag' : 'menu-status'}>
              {b.text}
            </li>
          ))}
        </ul>
      ) : null}
      {item.shortDescription === null ? null : (
        <p lang={item.lang} className="menu-lead">
          {item.shortDescription}
        </p>
      )}
      {item.description === null ? null : (
        <p lang={item.lang} className="menu-description">
          {item.description}
        </p>
      )}
      {item.groups.map((g, index) => (
        <Group key={index} group={g} view={view} messages={messages} locale={locale} />
      ))}
    </li>
  );
}

function Group({ group, view, messages, locale }: Ctx & { group: GroupView }) {
  const rule = selectionRule(group, messages);
  return (
    <div className="menu-group">
      <p className="menu-group-title">
        <span lang={group.lang} className="font-medium">
          {group.name}
        </span>
        <span className="menu-muted">
          {' · '}
          {group.required ? messages.menu.required : messages.menu.optional}
          {rule === undefined ? null : ` · ${rule}`}
        </span>
      </p>
      <ul className="menu-options">
        {group.options.map((o, index) => (
          <Option key={index} option={o} view={view} messages={messages} locale={locale} />
        ))}
      </ul>
    </div>
  );
}

function Option({ option, view, messages, locale }: Ctx & { option: OptionView }) {
  const delta = deltaText(option.priceDeltaMinor, view, locale);
  return (
    <li className="menu-option">
      <span className="menu-option-name">
        <span lang={option.lang}>{option.name}</span>
        {option.available ? null : (
          <span className="menu-muted">
            {' · '}
            {messages.menu.optionUnavailable}
          </span>
        )}
      </span>
      {delta === undefined ? null : <span className="menu-price">{delta}</span>}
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

/** An option's price difference: "+€1.50", "−€0.50" (true minus sign); none for zero. */
export function deltaText(
  deltaMinor: number,
  view: Pick<MenuView, 'currency'>,
  locale: Locale,
): string | undefined {
  if (deltaMinor === 0) return undefined;
  const formatted = formatMinorPrice(locale, Math.abs(deltaMinor), view.currency);
  return `${deltaMinor > 0 ? '+' : '−'}${formatted}`;
}

/** The selection rule from the published counts: "Choose: 2", "Choose: 1–3", "Choose: up to 3". */
export function selectionRule(
  group: Pick<GroupView, 'minSelect' | 'maxSelect'>,
  messages: Messages,
): string | undefined {
  const { minSelect: min, maxSelect: max } = group;
  if (max === 0) return undefined;
  if (min === max) return `${messages.menu.choose} ${String(max)}`;
  if (min === 0) return `${messages.menu.choose} ${messages.menu.upTo} ${String(max)}`;
  return `${messages.menu.choose} ${String(min)}–${String(max)}`;
}

function EmptyNote({ text }: { text: string }) {
  return <p className="mt-3 text-ink-muted">{text}</p>;
}
