'use client';

import { ThemeProvider } from 'next-themes';
import { Shell } from './Shell';
import { TrackingProvider } from './TrackingProvider';

export function Providers({ children }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TrackingProvider><Shell>{children}</Shell></TrackingProvider>
    </ThemeProvider>
  );
}
