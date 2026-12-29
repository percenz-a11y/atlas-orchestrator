import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface OfflineReadyState {
  /** Flips true only inside the real onOfflineReady callback, once precaching has genuinely completed. */
  offlineReady: boolean;
  needRefresh: boolean;
  updateNow: () => void;
}

export function useOfflineReady(): OfflineReadyState {
  const [offlineReady, setOfflineReady] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateServiceWorker, setUpdateServiceWorker] = useState<((reload?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const update = registerSW({
      onOfflineReady() {
        setOfflineReady(true);
      },
      onNeedRefresh() {
        setNeedRefresh(true);
      },
    });
    setUpdateServiceWorker(() => update);
  }, []);

  function updateNow() {
    void updateServiceWorker?.(true);
  }

  return { offlineReady, needRefresh, updateNow };
}
