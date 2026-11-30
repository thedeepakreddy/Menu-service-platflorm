'use client';

import { useMessages } from '../i18n/client';
import { EmptyState } from './empty-state';

/**
 * The generic failure state (Doc 03 §20 "network failure": explain and offer retry). It never
 * shows error details: they stay in server logs.
 *
 * `retry` is Next.js's error-boundary retry: it refreshes the route's server data and then
 * re-renders. A plain `reset` would only re-render the already failed server payload, so the
 * button would never ask the server again (Phase 5 Run 1 finding F-R1-01). Retrying is always the
 * visitor's choice: one request per press, never automatic.
 */
export function ErrorState({
  retry,
  secondary,
}: {
  retry: () => void;
  secondary?: React.ReactNode;
}) {
  const messages = useMessages();
  return (
    <>
      {/* React hoists this into <head>: the error state has its own title (WCAG 2.4.2). */}
      <title>{messages.error.title}</title>
      <EmptyState
        title={messages.error.title}
        body={messages.error.body}
        action={
          <>
            <button type="button" className="ui-button" onClick={retry}>
              {messages.error.retry}
            </button>
            {secondary}
          </>
        }
      />
    </>
  );
}
