import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

let capturedCallbacks: { onOfflineReady?: () => void; onNeedRefresh?: () => void } = {};

vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: { onOfflineReady?: () => void; onNeedRefresh?: () => void }) => {
    capturedCallbacks = options;
    return vi.fn();
  },
}));

// Imported after the mock so the module under test picks up the mocked virtual module.
const { useOfflineReady } = await import('./useOfflineReady');

function Probe() {
  const { offlineReady, needRefresh } = useOfflineReady();
  return (
    <div>
      <span data-testid="offline-ready">{String(offlineReady)}</span>
      <span data-testid="need-refresh">{String(needRefresh)}</span>
    </div>
  );
}

describe('useOfflineReady', () => {
  it('starts with offlineReady false and only flips true once onOfflineReady actually fires', async () => {
    render(<Probe />);

    expect(screen.getByTestId('offline-ready')).toHaveTextContent('false');

    act(() => {
      capturedCallbacks.onOfflineReady?.();
    });

    await waitFor(() => expect(screen.getByTestId('offline-ready')).toHaveTextContent('true'));
  });

  it('starts with needRefresh false and only flips true once onNeedRefresh fires', async () => {
    render(<Probe />);

    expect(screen.getByTestId('need-refresh')).toHaveTextContent('false');

    act(() => {
      capturedCallbacks.onNeedRefresh?.();
    });

    await waitFor(() => expect(screen.getByTestId('need-refresh')).toHaveTextContent('true'));
  });
});
