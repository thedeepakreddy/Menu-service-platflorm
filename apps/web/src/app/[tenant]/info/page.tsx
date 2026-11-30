import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EmptyState, EmptyStateLink, StatePage } from '../../../customer/empty-state';
import { elsewhere } from '../../../customer/elsewhere';
import { tabHref } from '../../../customer/tabs';
import { getRequestLocale } from '../../../i18n/server';
import { getPublicTenant } from '../../../public/server';

type Props = { params: Promise<{ tenant: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestLocale();
  return { title: messages.nav.info };
}

/** Venue information tab. No content of this kind is published in Phase 3 (D-040 O-4, O-5). */
export default async function TenantInfoPage({ params }: Props) {
  const { tenant } = await params;
  const resolved = await getPublicTenant(tenant);
  if (resolved.kind !== 'found') notFound();
  const { messages } = await getRequestLocale();
  return (
    <StatePage aside={elsewhere(resolved.tenant.slug, 'info', messages)}>
      <EmptyState
        eyebrow={messages.nav.info}
        title={messages.empty.infoTitle}
        body={messages.empty.infoBody}
        action={
          <EmptyStateLink href={tabHref(resolved.tenant.slug, 'home')}>
            {messages.empty.backHome}
          </EmptyStateLink>
        }
      />
    </StatePage>
  );
}
