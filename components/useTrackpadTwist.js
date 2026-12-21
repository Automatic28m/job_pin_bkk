'use client';

import { useEffect } from 'react';
import { snapToNorth, twistAfterSlack } from '@/lib/camera';

/**
 * Safari on a Mac reports two-finger pinches and twists on the trackpad as gesture events, which the map library
 * does not read. Other browsers do not report twists. Touch screens are left to the map library.
 */
export function useTrackpadTwist(map) {
  useEffect(() => {
    if (!map || navigator.maxTouchPoints > 0) return undefined;
    const element = map.getCanvasContainer();
    let start = null;
    const begin = (event) => {
      event.preventDefault();
      map.stop();
      const box = element.getBoundingClientRect();
      start = { bearing: map.getBearing(), zoom: map.getZoom(), around: map.unproject([event.clientX - box.left, event.clientY - box.top]) };
    };
    const change = (event) => {
      if (!start) return;
      event.preventDefault();
      const twist = twistAfterSlack(event.rotation);
      map.easeTo({ bearing: twist === 0 ? start.bearing : snapToNorth(start.bearing - twist), zoom: start.zoom + Math.log2(event.scale), around: start.around, duration: 0 });
    };
    const end = (event) => { event.preventDefault(); start = null; };
    element.addEventListener('gesturestart', begin);
    element.addEventListener('gesturechange', change);
    element.addEventListener('gestureend', end);
    return () => {
      element.removeEventListener('gesturestart', begin);
      element.removeEventListener('gesturechange', change);
      element.removeEventListener('gestureend', end);
    };
  }, [map]);
}
