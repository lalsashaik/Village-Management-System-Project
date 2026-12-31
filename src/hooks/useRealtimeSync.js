import { useEffect, useRef } from 'react';
import { onValue } from 'firebase/database';

/**
 * Real-time Firebase RTDB subscription hook for public portal views.
 * - Subscribes to public RTDB refs/queries returned by `getTargets()`.
 * - Skips each listener's initial mount snapshot so first-load state isn't double-fetched.
 * - Debounces concurrent database writes (250ms) and invokes `onSync()` silently.
 * - Also triggers sync when browser tab or mobile app regains visibility/focus.
 */
export function useRealtimeSync(
  getTargets,
  onSync,
  deps = [],
  { enabled = true, debounceMs = 250 } = {}
) {
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const getTargetsRef = useRef(getTargets);
  getTargetsRef.current = getTargets;

  useEffect(() => {
    if (!enabled) return undefined;

    const rawTargets = typeof getTargetsRef.current === 'function' ? getTargetsRef.current() : [];
    const validTargets = (Array.isArray(rawTargets) ? rawTargets : []).filter(Boolean);
    let timer = null;

    const scheduleSync = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        onSyncRef.current?.();
      }, debounceMs);
    };

    const unsubs = validTargets.map((targetRef) => {
      let initialized = false;
      return onValue(
        targetRef,
        () => {
          if (!initialized) {
            initialized = true;
            return;
          }
          scheduleSync();
        },
        () => {
          // Gracefully ignore transient rules/network errors on optional streams
        }
      );
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleSync();
      }
    };
    const handleFocus = () => scheduleSync();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      if (timer) clearTimeout(timer);
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // Ignore unsubscribe errors
        }
      });
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, debounceMs, ...deps]);
}

export default useRealtimeSync;
