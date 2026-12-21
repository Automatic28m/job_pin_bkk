'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, List, Map, Settings as SettingsIcon } from 'lucide-react';
import { SITE } from '@/lib/config';
import { Settings } from './Settings';
import { useTracking } from './TrackingProvider';
import { Tooltip } from './Tooltip';

const LINKS = [['/', 'Map', Map], ['/dashboard/', 'Dashboard', LayoutDashboard], ['/jobs/', 'Jobs', List]];

function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-lg">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden className="fill-primary"><path fillRule="evenodd" d="M12 1.5a8.5 8.5 0 0 0-8.5 8.5c0 5.9 6.5 11.3 8 12.4a.9.9 0 0 0 1 0c1.500-1.100 8-6.500 8-12.400A8.500 8.500 0 0 0 12 1.500Zm0 5a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7Z" /></svg>
      <span><span className="font-semibold">{SITE.name}</span> {SITE.suffix}</span>
    </Link>
  );
}

export function Shell({ children }) {
  const pathname = usePathname();
  const { available, ready } = useTracking();
  const [settings, setSettings] = useState(false);
  const onMap = pathname === '/';
  const isActive = (href) => pathname.replace(/\/$/, '') === href.replace(/\/$/, '');

  return (
    <>
      <header className={`hidden h-16 items-center justify-between px-4 lg:flex ${onMap ? 'pointer-events-none fixed inset-x-0 top-0 z-20 *:pointer-events-auto' : 'panel panel-read panel-bar sticky top-0 z-20'}`}>
        <div className={onMap ? 'panel flex h-12 items-center !rounded-full px-4' : 'flex w-40 items-center'}><Logo /></div>
        <nav aria-label="Main" className={`flex gap-1 rounded-full p-1 ${onMap ? 'panel !rounded-full' : 'bg-hover'}`}>
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined} className={`grid h-10 place-items-center rounded-full px-5 text-sm font-medium transition-colors ${isActive(href) ? 'bg-primary text-on-primary' : 'hover:bg-hover'}`}>{label}</Link>
          ))}
        </nav>
        <div className={onMap ? 'panel !rounded-full' : 'flex w-40 justify-end'}>
          <Tooltip label="Settings"><button type="button" aria-label="Settings" onClick={() => setSettings(true)} className="btn btn-icon"><SettingsIcon size={18} aria-hidden /></button></Tooltip>
        </div>
      </header>

      {ready && !available && (
        <p role="alert" className="fixed inset-x-3 top-3 z-40 mx-auto max-w-md rounded-xl border border-danger bg-surface p-3 text-center text-sm lg:top-20">This browser blocks site storage. You can browse jobs, but changes will be lost when you close this page.</p>
      )}

      {children}

      <nav aria-label="Main" className="panel panel-read panel-bar fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 lg:hidden" style={{ height: 'var(--nav-height)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {LINKS.map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-1 text-xs ${isActive(href) ? 'font-semibold text-primary' : 'text-muted'}`}><Icon size={20} aria-hidden />{label}</Link>
        ))}
        <button type="button" onClick={() => setSettings(true)} className="flex flex-col items-center justify-center gap-1 text-xs text-muted"><SettingsIcon size={20} aria-hidden />Settings</button>
      </nav>

      <Settings open={settings} onClose={() => setSettings(false)} />
    </>
  );
}
