import '@fontsource-variable/inter';
import '@fontsource-variable/noto-sans-thai';
import './globals.css';
import { Providers } from '@/components/Providers';
import { SITE } from '@/lib/config';

export const metadata = {
  title: { default: `${SITE.name} ${SITE.suffix}`, template: `%s · ${SITE.name} ${SITE.suffix}` },
  description: SITE.description,
  robots: { index: false, follow: false },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F8FB' },
    { media: '(prefers-color-scheme: dark)', color: '#021526' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" /></head>
      <body className="font-sans antialiased"><Providers>{children}</Providers></body>
    </html>
  );
}
