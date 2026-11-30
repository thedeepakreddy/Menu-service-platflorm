import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { TabNav } from '../../customer/tab-nav';
import { HeaderLocale } from '../../i18n/header-locale';
import { localeSwitchAvailable } from '../../i18n/locale-footer';
import { getRequestLocale } from '../../i18n/server';
import { tabHref } from '../../customer/tabs';
import { getPublicTenant } from '../../public/server';

/**
 * Public tenant entry and customer shell (Phase 3; Doc 05 §13, Doc 03 §3, §16; D-027, D-040;
 * redesign D-052: header with the venue name and the four tabs as words; no fixed bar). The
 * tenant comes ONLY from the validated route segment, resolved server-side by the API on every
 * request: never from a header, cookie, host name or client state. Anything but an active tenant
 * with a canonical slug is the shared not-found page.
 */
export const dynamic = 'force-dynamic';

type Props = { children: ReactNode; params: Promise<{ tenant: string }> };

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { tenant } = await params;
  const resolved = await getPublicTenant(tenant);
  const robots = { index: false, follow: false };
  if (resolved.kind !== 'found') return { robots };
  const name = resolved.tenant.displayName;
  return { title: { default: name, template: `%s – ${name}` }, robots };
}

export default async function TenantLayout({ children, params }: Props) {
  const { tenant } = await params;
  const resolved = await getPublicTenant(tenant);
  if (resolved.kind !== 'found') notFound();
  const { slug, displayName } = resolved.tenant;
  const { messages } = await getRequestLocale();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="on-inverse bg-inverse text-on-inverse">
        <div className="ui-container flex flex-wrap items-center gap-x-6 md:flex-nowrap">
          <Link
            href={tabHref(slug, 'home')}
            prefetch={false}
            className="min-w-0 flex-1 truncate py-3.5 font-display text-[1.25rem] font-bold tracking-tight md:py-0 md:text-[1.375rem]"
          >
            {displayName}
          </Link>
          <TabNav slug={slug} />
          {localeSwitchAvailable ? (
            <div className="shrink-0">
              <HeaderLocale />
            </div>
          ) : null}
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-line">
        <div className="ui-container flex flex-wrap items-center justify-between gap-4 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          <p className="min-w-0 font-display text-[1.0625rem] font-bold wrap-anywhere">
            {displayName}
          </p>
          <p className="text-[0.8125rem] text-ink-subtle">{messages.platform.name}</p>
        </div>
      </footer>
    </div>
  );
}
