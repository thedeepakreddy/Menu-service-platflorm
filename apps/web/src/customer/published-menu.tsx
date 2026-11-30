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
 * The published menu (Phase 5 Runs 1 – 2, D-050, D-051; Doc 03 §7, §8, §15, §16; redesign D-052).
 *
 * Server-rendered. A large title with the menu's language choice, a sticky strip of section chips,
 * then the menus (h2), categories (h3) and subcategories (h4), each labelled by its heading.
 *
 * - **Dishes** are rows: name, grey tags, short description, price, and an outlined state when
 *   unavailable. A dish with a full description or options opens a native disclosure ("Details")
 *   showing them; nothing else about a dish is interactive, and options are information only
 *   (no checkbox, no selection, no cart). Closed details are not laid out, and each category is
 *   rendered only near the viewport (`menu-section`, CSS `content-visibility`), which keeps very
 *   large menus responsive (G-423, Run 3).
 * - Tenant text is rendered as text only (React escapes it), each record with the `lang` of the
 *   text it is shown in; interface strings keep the visitor's locale. A record shown in its
 *   original language because no translation exists is stated, never hidden.
 * - Monochrome: availability, flags and requirements are words, never colour.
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
    <main id="main">
      <div className="ui-container pt-10 md:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h1 className="ui-page-title">{title}</h1>
          {languageSwitch && view.locales.length > 1 ? (
            <LocaleSwitcher
              locales={view.locales}
              label={messages.menu.languageLabel}
              changeLabel={messages.menu.languageChange}
            />
          ) : null}
        </div>
        {notice === undefined ? null : (
          <p className="mt-6 max-w-[62ch] border-l-4 border-ink py-1 pl-4 text-[0.9375rem] text-ink-muted">
            {notice}
          </p>
        )}
      </div>
      {entries.length > 0 ? (
        <MenuContents label={messages.menu.sectionsLabel} entries={entries} />
      ) : null}
      <div className="ui-container pb-20">
        {view.menus.map((menu) => (
          <section
            key={menu.id}
            id={menu.id}
            aria-labelledby={`${menu.id}-heading`}
            className="mt-12 scroll-mt-24 md:mt-16"
          >
            <h2 id={`${menu.id}-heading`} lang={menu.lang} className="menu-h2">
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
      className={[level === 3 ? 'menu-section mt-10' : 'mt-8', 'scroll-mt-24'].join(' ')}
    >
      <Heading
        id={`${section.id}-heading`}
        lang={section.lang}
        className={level === 3 ? 'menu-h3' : 'menu-h4'}
      >
        {section.name}
      </Heading>
      {section.items.length > 0 ? (
        <ul className="menu-list">
          {section.items.map((item, index) => (
            // Position is the identity: items have no public identifier (G-404).
            <Dish key={index} item={item} {...ctx} />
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

function Dish({ item, view, messages, locale }: Ctx & { item: ItemView }) {
  const hasDetails = item.description !== null || item.groups.length > 0;
  // Phrasing content only: the same markup is valid inside a <summary>.
  const head = (
    <>
      <span className="dish-main">
        <span lang={item.lang} className={item.available ? 'dish-name' : 'dish-name-off'}>
          {item.name}
        </span>
        {item.flags.length > 0 ? (
          <span className="dish-tags">
            {item.flags.map((f) => (
              <span key={f} className="ui-tag">
                {messages.menu.flags[f]}
              </span>
            ))}
          </span>
        ) : null}
        {item.shortDescription === null ? null : (
          <span lang={item.lang} className="dish-lead block">
            {item.shortDescription}
          </span>
        )}
        {item.translated ? null : (
          <span className="dish-note block">{messages.menu.inLanguage[item.lang]}</span>
        )}
      </span>
      <span className="dish-side">
        <span className="dish-price">{priceText(item.price, view, messages, locale)}</span>
        {item.available ? null : <span className="ui-state">{messages.menu.unavailable}</span>}
        {hasDetails ? <span className="dish-more">{messages.menu.details}</span> : null}
      </span>
    </>
  );
  if (!hasDetails) {
    return (
      <li className="dish">
        <div className="dish-plain">{head}</div>
      </li>
    );
  }
  return (
    <li className="dish">
      <details className="group">
        <summary className="dish-summary">{head}</summary>
        <div className="dish-body">
          {item.description === null ? null : (
            <p lang={item.lang} className="dish-description">
              {item.description}
            </p>
          )}
          {item.groups.length > 0 ? (
            <>
              <p className="mods-heading">
                {messages.menu.optionsHeading}{' '}
                <span className="mods-rule">({messages.menu.optionsNote})</span>
              </p>
              {item.groups.map((g, index) => (
                <Group key={index} group={g} view={view} messages={messages} locale={locale} />
              ))}
            </>
          ) : null}
        </div>
      </details>
    </li>
  );
}

function Group({ group, view, messages, locale }: Ctx & { group: GroupView }) {
  const rule = selectionRule(group, messages);
  return (
    <div className="mods">
      <p className="mods-title">
        <span lang={group.lang} className="font-semibold">
          {group.name}
        </span>
        <span className="mods-rule">
          {group.required ? messages.menu.required : messages.menu.optional}
          {rule === undefined ? null : ` · ${rule}`}
        </span>
      </p>
      <ul>
        {group.options.map((o, index) => (
          <Option key={index} option={o} view={view} messages={messages} locale={locale} />
        ))}
      </ul>
    </div>
  );
}

function Option({ option, view, locale, messages }: Ctx & { option: OptionView }) {
  const delta = deltaText(option.priceDeltaMinor, view, locale);
  return (
    <li className="mod">
      <span className="mod-name">
        <span lang={option.lang}>{option.name}</span>
        {option.available ? null : (
          <span className="mods-rule">
            {' · '}
            {messages.menu.optionUnavailable}
          </span>
        )}
      </span>
      {delta === undefined ? null : <span className="mod-price">{delta}</span>}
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
  return <p className="mt-3 border-t border-line pt-4 text-ink-muted">{text}</p>;
}
