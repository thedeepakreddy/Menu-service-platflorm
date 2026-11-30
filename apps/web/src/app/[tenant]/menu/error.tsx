'use client';

import { useParams } from 'next/navigation';

import { ErrorState } from '../../../customer/error-state';
import { EmptyStateLink } from '../../../customer/empty-state';
import { tabHref } from '../../../customer/tabs';
import { useMessages } from '../../../i18n/client';

/**
 * Menu tab failure (Phase 5 Run 1; Doc 03 §20 "network failure: preserve safe context, retry and
 * explain"). Reached only after the layout resolved the venue, so the venue's header and tabs stay
 * usable around it; only the menu failed (API unavailable, or a reply or stored snapshot that the
 * contract does not allow). Nothing from the failed menu is shown.
 */
export default function MenuError({ retry }: { error: Error; retry: () => void }) {
  const messages = useMessages();
  const { tenant } = useParams<{ tenant: string }>();
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 pt-8 pb-12 sm:px-6 md:pt-14">
      <ErrorState
        retry={retry}
        secondary={
          <EmptyStateLink href={tabHref(tenant, 'home')}>{messages.empty.backHome}</EmptyStateLink>
        }
      />
    </main>
  );
}
