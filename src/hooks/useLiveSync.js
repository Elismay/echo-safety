import { useEffect, useRef } from 'react';

/**
 * Keeps UI state fresh without a page reload.
 *
 * Runs `callback` when:
 *  - another tab writes one of `storageKeys` (instant, via the `storage` event),
 *  - the tab becomes visible or regains focus again,
 *  - every `intervalMs` while the tab is visible (this is the path a real
 *    backend would use; with localStorage it simply re-reads local data).
 *
 * Overlapping runs are skipped and errors are swallowed so a failed poll never
 * surfaces as a UI error; the next tick simply tries again.
 */
export const useLiveSync = (
  callback,
  { enabled = true, intervalMs = 5000, storageKeys = [] } = {},
) => {
  const callbackRef = useRef(callback);
  const keysSignature = storageKeys.join('|');

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    const keys = keysSignature ? keysSignature.split('|') : [];
    let isRunning = false;

    const run = async () => {
      if (isRunning || document.visibilityState === 'hidden') return;
      isRunning = true;
      try {
        await callbackRef.current();
      } catch {
        // Ignore: the next tick retries.
      } finally {
        isRunning = false;
      }
    };

    const handleStorage = (event) => {
      if (event.key === null || keys.includes(event.key)) void run();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void run();
    };

    const timer = intervalMs > 0 ? window.setInterval(run, intervalMs) : null;
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timer !== null) window.clearInterval(timer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, intervalMs, keysSignature]);
};

export default useLiveSync;
