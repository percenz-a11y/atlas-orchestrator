import { useState } from 'react';
import { useOfflineReady } from './useOfflineReady';

export function OfflineReadyBanner() {
  const { offlineReady, needRefresh, registrationError, updateError, updateNow } = useOfflineReady();
  const [dismissed, setDismissed] = useState(false);

  if (registrationError && !dismissed) {
    return (
      <div role="alert">
        <span>Offline support could not be enabled: {registrationError}. The app still works, but won't be usable without a network connection.</span>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss">
          Dismiss
        </button>
      </div>
    );
  }

  if (needRefresh) {
    return (
      <div role="status">
        <span>An update is available.</span>
        <button type="button" onClick={updateNow}>
          Reload to update
        </button>
        {updateError && <span role="alert"> Failed to update: {updateError}. You can keep using the current version.</span>}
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
