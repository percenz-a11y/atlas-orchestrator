// Test-only stand-in for the `virtual:pwa-register` module that vite-plugin-pwa
// generates at build time. Only exists so Vitest (which doesn't run the PWA
// plugin) can resolve the import; individual tests override it with vi.mock.
export function registerSW(_options?: {
  onOfflineReady?: () => void;
  onNeedRefresh?: () => void;
}): (reloadPage?: boolean) => Promise<void> {
  return async () => {};
}
