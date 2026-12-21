'use client';

import { useSyncExternalStore } from 'react';
import { bangkokToday } from '@/lib/freshness';

const subscribe = () => () => {};

/**
 * Today's date in Bangkok, or null while the page is pre-rendered. The site is built ahead of
 * time, so anything that depends on today's date is only drawn in the browser.
 */
export function useToday() {
  return useSyncExternalStore(subscribe, () => bangkokToday(), () => null);
}
