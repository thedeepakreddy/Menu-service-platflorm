'use client';

import { StatePage } from '../customer/empty-state';
import { ErrorState } from '../customer/error-state';

/**
 * Generic failure state for any route without a closer boundary (Phase 3; Doc 03 §20), for
 * example when the venue itself cannot be resolved.
 */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <StatePage>
      <ErrorState retry={retry} />
    </StatePage>
  );
}
