import { useState } from 'react';
import { useOfflineReady } from './useOfflineReady';

export function OfflineReadyBanner() {
  const { offlineReady, needRefresh, updateNow } = useOfflineReady();
  const [dismissed, setDismissed] = useState(false);

  if (needRefresh) {
    return (
      <div role="status">
        <span>An update is available.</span>
        <button type="button" onClick={updateNow}>
          Reload to update
        </button>
      </div>
    );
  }

  if (offlineReady && !dismissed) {
    return (
      <div role="status">
        <span>This app is ready to work offline.</span>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss">
          Dismiss
        </button>
      </div>
    );
  }

  return null;
}
