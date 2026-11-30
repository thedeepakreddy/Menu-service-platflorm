import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import { LocaleProvider } from '../i18n/client';
import { getRequestLocale } from '../i18n/server';
import './globals.css';

/**
 * Inter (redesign, D-052): one variable file, self-hosted from this origin (`font-src 'self'`),
 * subset to the glyphs the platform's languages need; see `src/fonts/README.md`. Weight and optical
 * size are variable, so headings use Inter Display's forms automatically.
 */
const inter = localFont({
  src: '../fonts/InterVariable-latin.woff2',
  variable: '--font-inter',
  weight: '100 900',
  display: 'swap',
});

/**
 * Root layout. The document language and direction follow the request's resolved locale
 * (Doc 03 §15; D-040 O-2, O-10). Every page stays out of search indexes in Phase 3 (D-009, O-7).
 */
export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestLocale();
  return { title: messages.platform.name, robots: { index: false, follow: false } };
}

/** Lets content use the full screen on phones with rounded corners (safe areas are padded). */
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, dir, messages } = await getRequestLocale();
  return (
    <html lang={locale} dir={dir} className={inter.variable}>
      <body className="min-h-screen bg-surface text-ink antialiased">
        {/* First focusable element on every page (WCAG 2.4.1). Every page's <main> has id="main". */}
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-inverse px-5 py-3 font-semibold text-on-inverse focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {messages.skipToContent}
        </a>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
