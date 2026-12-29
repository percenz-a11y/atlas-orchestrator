import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

let capturedCallbacks: {
  onOfflineReady?: () => void;
  onNeedRefresh?: () => void;
  onRegisterError?: (error: unknown) => void;
} = {};

let updateImpl: (reload?: boolean) => Promise<void> = async () => {};

vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: typeof capturedCallbacks) => {
    capturedCallbacks = options;
    return (reload?: boolean) => updateImpl(reload);
  },
}));

// Imported after the mock so the module under test picks up the mocked virtual module.
const { useOfflineReady } = await import('./useOfflineReady');

function Probe() {
  const { offlineReady, needRefresh, registrationError, updateError, updateNow } = useOfflineReady();
  return (
    <div>
      <span data-testid="offline-ready">{String(offlineReady)}</span>
      <span data-testid="need-refresh">{String(needRefresh)}</span>
      <span data-testid="registration-error">{registrationError ?? ''}</span>
      <span data-testid="update-error">{updateError ?? ''}</span>
      <button onClick={updateNow}>update now</button>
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

  it('surfaces a registration error instead of failing silently when the service worker fails to register', async () => {
    render(<Probe />);

    expect(screen.getByTestId('registration-error')).toHaveTextContent('');

    act(() => {
      capturedCallbacks.onRegisterError?.(new Error('network request failed'));
    });

    await waitFor(() => expect(screen.getByTestId('registration-error')).toHaveTextContent('network request failed'));
  });

  it('surfaces an update error instead of discarding it silently when applying an update fails', async () => {
    updateImpl = async () => {
      throw new Error('failed to activate new service worker');
    };
    const user = (await import('@testing-library/user-event')).default.setup();
    render(<Probe />);

    expect(screen.getByTestId('update-error')).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'update now' }));

    await waitFor(() =>
      expect(screen.getByTestId('update-error')).toHaveTextContent('failed to activate new service worker'),
    );

    updateImpl = async () => {}; // reset for subsequent tests
  });
});
