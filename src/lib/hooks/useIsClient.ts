"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * `true` only after the component has mounted in the browser.
 *
 * Browser-owned data (`localStorage`) cannot be read during server rendering, so
 * components that depend on it render a neutral placeholder first and the real
 * content after mount. Using `useSyncExternalStore` keeps the server and first
 * client render identical, which is what prevents hydration mismatches.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
