// Values shared by the Playwright configuration and the e2e seed project (Phase 5 Run 1).
// Synthetic, test-only values (never secrets).

export const API_PORT = '4100';
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
/** The BFF credential shared by the e2e web and API servers. */
export const E2E_BFF_CREDENTIAL = 'synthetic-e2e-bff-credential-not-a-secret-0001';
