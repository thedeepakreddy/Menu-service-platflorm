import { EmptyState, StatePage } from '../customer/empty-state';
import { LocaleFooter } from '../i18n/locale-footer';
import { getRequestLocale } from '../i18n/server';

/**
 * The one tenant-safe "not found" page (Doc 03 §3, §20; D-027; D-040 O-1). Unknown, suspended,
 * retired, reserved and non-canonical tenant addresses all end here and are indistinguishable: the
 * page names no tenant, reveals nothing about why, and offers no link to a tenant.
 */
export default async function NotFound() {
  const { messages } = await getRequestLocale();
  return (
    <>
      <StatePage>
        <EmptyState title={messages.notFound.title} body={messages.notFound.body} />
      </StatePage>
      <LocaleFooter />
    </>
  );
}
