import { LocaleFooter } from '../i18n/locale-footer';
import { getRequestLocale } from '../i18n/server';

/** The platform root. It names no tenant and lists none (no tenant directory, D-027). */
export default async function PlatformHome() {
  const { messages } = await getRequestLocale();
  return (
    <>
      <main id="main" className="on-inverse bg-inverse text-on-inverse">
        <div className="ui-container pt-20 pb-24 md:pt-32 md:pb-36">
          <h1 className="ui-display max-w-[18ch] text-[2.75rem] leading-[1.02] md:text-[4.5rem]">
            {messages.platform.name}
          </h1>
          <p className="mt-6 max-w-[52ch] text-[1.125rem] leading-relaxed text-on-inverse-muted">
            {messages.platform.intro}
          </p>
        </div>
      </main>
      <LocaleFooter />
    </>
  );
}
