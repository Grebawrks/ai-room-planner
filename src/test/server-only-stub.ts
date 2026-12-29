/**
 * Empty stand-in for the `server-only` package during tests.
 *
 * The real package throws when imported outside a React Server Component, and
 * Vitest runs in a jsdom environment. Aliasing it to this stub lets server
 * modules such as `src/lib/ai/config.ts` be unit tested directly.
 */
export {};
