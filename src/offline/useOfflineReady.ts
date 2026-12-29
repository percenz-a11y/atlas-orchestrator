import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface OfflineReadyState {
  /** Flips true only inside the real onOfflineReady callback, once precaching has genuinely completed. */
  offlineReady: boolean;
  needRefresh: boolean;
  /** Set if service worker registration itself failed; offline support is simply unavailable, not a crash. */
  registrationError: string | null;
  updateNow: () => void;
}

export function useOfflineReady(): OfflineReadyState {
  const [offlineReady, setOfflineReady] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [updateServiceWorker, setUpdateServiceWorker] = useState<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const update = registerSW({
      onOfflineReady() {
        setOfflineReady(true);
      },
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onRegisterError(error) {
        setRegistrationError(error instanceof Error ? error.message : 'Failed to register the service worker.');
      },
    });
    setUpdateServiceWorker(() => update);
  }, []);

  function updateNow() {
    void updateServiceWorker?.(true);
  }

  return { offlineReady, needRefresh, registrationError, updateNow };
}
