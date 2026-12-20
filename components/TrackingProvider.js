'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createTrackingStore } from '@/lib/tracking';

const TrackingContext = createContext(null);
const EMPTY = { home: null, applications: {}, available: true, ready: false };

// Reading `window.localStorage` itself can throw when the browser blocks site data.
const browserStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
};

export function TrackingProvider({ children }) {
  const [store] = useState(() => createTrackingStore(browserStorage));
  const [state, setState] = useState(EMPTY);

  const actions = useMemo(() => {
    const refresh = async () => setState({ ...(await store.list()), ready: true });
    const thenRefresh = (action) => async (...args) => {
      const result = await action(...args);
      await refresh();
      return result;
    };
    return {
      refresh,
      save: thenRefresh(store.save),
      setHome: thenRefresh(store.setHome),
      importAll: thenRefresh(store.importAll),
      exportAll: store.exportAll,
    };
  }, [store]);

  useEffect(() => {
    actions.refresh();
    // Keeps several open tabs in step.
    window.addEventListener('storage', actions.refresh);
    return () => window.removeEventListener('storage', actions.refresh);
  }, [actions]);

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <TrackingContext value={value}>{children}</TrackingContext>;
}

export const useTracking = () => useContext(TrackingContext);
