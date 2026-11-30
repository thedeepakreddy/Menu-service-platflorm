import Link from 'next/link';

import { ArrowIcon } from './icons';
import type { ReactNode } from 'react';

/**
 * An honest public state (Phase 3, D-040 O-4; Doc 03 §20; redesign D-052): what is missing or
 * wrong, what the visitor can do instead, and a way on. Typographic, monochrome and quiet: a
 * heavy rule, a serif heading, one paragraph, the actions. No illustration, no panel, and never a
 * placeholder that looks like real content.
 */
export function EmptyState({
  eyebrow,
  title,
  body,
  action,
}: {
  /** A short context label above the heading (the tab's name); omitted where it would reveal state. */
  eyebrow?: string;
  title: string;
  body: string;
  /** The way forward (back home, try again); omitted when there is nowhere meaningful to go. */
  action?: ReactNode;
}) {
  return (
    <section aria-labelledby="empty-title" className="max-w-[42rem] border-t-4 border-ink pt-6">
      {eyebrow === undefined ? null : <p className="ui-eyebrow">{eyebrow}</p>}
      <h1 id="empty-title" className="ui-display mt-2 text-[2.25rem] leading-[1.08] md:text-[3rem]">
        {title}
      </h1>
      <p className="mt-4 max-w-[46ch] text-[1.0625rem] leading-relaxed text-ink-muted">{body}</p>
      {action === undefined ? null : <div className="mt-8 flex flex-wrap gap-3">{action}</div>}
    </section>
  );
}

/** Secondary action: an outlined pill link. */
export function EmptyStateLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} prefetch={false} className="ui-button-outline">
      {children}
    </Link>
  );
}

/**
 * The page frame every public state sits in: aligned with the header. From 1024 px an optional
 * aside sits beside the state (for example, the venue's other tabs), so the page is composed, not
 * a lone block on an empty screen.
 */
export function StatePage({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <main id="main" className="ui-container pt-10 pb-20 md:pt-16">
      {aside === undefined ? (
        children
      ) : (
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-20">
          {children}
          {aside}
        </div>
      )}
    </main>
  );
}

/** Large links to other pages of the venue (real navigation only, nothing invented). */
export function ElsewhereLinks({
  heading,
  links,
}: {
  heading: string;
  links: { href: string; label: string; hint: string }[];
}) {
  return (
    <nav aria-labelledby="elsewhere-heading" className="lg:pt-6">
      <h2 id="elsewhere-heading" className="ui-eyebrow">
        {heading}
      </h2>
      <ul className="mt-4">
        {links.map((l) => (
          <li key={l.href} className="border-t-2 border-ink">
            <Link
              href={l.href}
              prefetch={false}
              className="group flex min-h-20 items-start justify-between gap-4 py-4"
            >
              <span>
                <span className="block text-[1.375rem] leading-tight font-extrabold tracking-[-0.02em]">
                  {l.label}
                </span>
                <span className="mt-1 block text-[0.9375rem] text-ink-muted">{l.hint}</span>
              </span>
              <span className="mt-1 transition-transform duration-150 ease-standard group-hover:translate-x-1">
                <ArrowIcon />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
