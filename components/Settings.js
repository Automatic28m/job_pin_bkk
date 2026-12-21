'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, House, Monitor, Moon, Sun, Upload, X } from 'lucide-react';
import { useTheme } from 'next-themes';
import { localToday } from './StatusSelect';
import { useTracking } from './TrackingProvider';
import { Tooltip } from './Tooltip';

const THEMES = [['system', 'System', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]];

export function Settings({ open, onClose }) {
  const dialog = useRef(null);
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { home, setHome, exportAll, importAll } = useTracking();
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (open) { setMessage(null); dialog.current.showModal(); } else dialog.current.close();
  }, [open]);

  const exportFile = async () => {
    const url = URL.createObjectURL(new Blob([await exportAll()], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `jobpin-backup-${localToday()}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: 'Backup file created.' });
  };

  const importFile = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    const result = await importAll(await file.text());
    setMessage(result.ok ? { text: `Imported ${result.count} ${result.count === 1 ? 'record' : 'records'}. Newer records were kept.` } : { error: true, text: `${result.error} Nothing was changed.` });
  };

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }} aria-labelledby="settings-title" className="panel panel-read fixed m-auto w-[min(440px,calc(100%-32px))] overflow-hidden bg-transparent p-0 text-text backdrop:bg-black/25">
      <div className="max-h-[calc(100dvh-32px)] space-y-6 overflow-y-auto p-5">
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-lg font-semibold">Settings</h2>
          <Tooltip label="Close"><button type="button" onClick={onClose} aria-label="Close settings" className="btn btn-icon"><X size={18} aria-hidden /></button></Tooltip>
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">Theme</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {THEMES.map(([value, label, Icon]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-control text-sm has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
                <input type="radio" name="theme" value={value} checked={open && theme === value} onChange={() => setTheme(value)} className="sr-only" />
                <Icon size={16} aria-hidden /> {label}
              </label>
            ))}
          </div>
        </fieldset>

        <section>
          <h3 className="text-sm font-semibold">Home location</h3>
          <p className="mt-1 text-sm text-muted">{home ? 'Distances are straight lines, not travel time.' : 'Set a point on the map to see the straight-line distance to each job.'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { onClose(); router.push('/?pick=home'); }} className="btn"><House size={16} aria-hidden /> {home ? 'Change on map' : 'Set on map'}</button>
            {home && <button type="button" onClick={() => setHome(null)} className="btn">Remove</button>}
          </div>
        </section>

        <section>
          <h3 className="text-sm font-semibold">Backup</h3>
          <p className="mt-1 text-sm text-muted">Your statuses, dates, notes and home stay in this browser. Export a file to back them up or move them to another device.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={exportFile} className="btn"><Download size={16} aria-hidden /> Export</button>
            <label className="btn cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
              <Upload size={16} aria-hidden /> Import
              <input type="file" accept="application/json,.json" onChange={importFile} className="sr-only" />
            </label>
          </div>
          <p role="status" className={`mt-2 text-sm ${message?.error ? 'text-danger' : 'text-muted'}`}>{message?.text}</p>
        </section>
      </div>
    </dialog>
  );
}
