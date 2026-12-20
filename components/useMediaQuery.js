'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Returns null while rendering on the server, then true or false. */
export function useMediaQuery(query) {
  const subscribe = useCallback((notify) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => null);
}
