'use client';

import { ErrorState } from '../customer/error-state';

/**
 * Generic failure state for any route without a closer boundary (Phase 3; Doc 03 §20), for
 * example when the venue itself cannot be resolved.
 */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-5xl px-4 pt-10 pb-12 sm:px-6 md:pt-20">
      <ErrorState retry={retry} />
    </main>
  );
}
