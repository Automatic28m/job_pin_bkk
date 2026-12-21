'use client';

import { useRef, useState } from 'react';

const ORDER = ['peek', 'half', 'full'];
const HEIGHTS = { peek: '148px', half: '52dvh', full: 'calc(100dvh - var(--nav-height) - 56px)' };

export function BottomSheet({ snap, onSnap, label, children }) {
  const sheet = useRef(null);
  const drag = useRef(null);
  const [height, setHeight] = useState(null);

  const start = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, height: sheet.current.offsetHeight, moved: false };
  };
  const move = (event) => {
    if (!drag.current) return;
    const delta = drag.current.y - event.clientY;
    if (Math.abs(delta) > 6) drag.current.moved = true;
    if (drag.current.moved) setHeight(Math.max(96, Math.min(window.innerHeight - 120, drag.current.height + delta)));
  };
  const end = () => {
    if (drag.current?.moved) {
      const current = sheet.current.offsetHeight;
      const targets = { peek: 148, half: window.innerHeight * 0.52, full: window.innerHeight - 120 };
      onSnap(ORDER.reduce((best, key) => (Math.abs(targets[key] - current) < Math.abs(targets[best] - current) ? key : best)));
    }
    setHeight(null);
  };
  const toggle = () => {
    // A drag also ends with a click, which must not change the position again.
    if (drag.current?.moved) { drag.current = null; return; }
    drag.current = null;
    onSnap(snap === 'full' ? 'peek' : ORDER[ORDER.indexOf(snap) + 1]);
  };

  return (
    <section ref={sheet} aria-label={label} className={`panel panel-read sheet fixed inset-x-0 z-20 flex flex-col !rounded-b-none ${height === null ? 'transition-[height] duration-200 ease-out' : ''}`} style={{ bottom: 'var(--nav-height)', height: height ?? HEIGHTS[snap] }}>
      <button type="button" aria-label={snap === 'full' ? 'Collapse panel' : 'Expand panel'} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={toggle} className="grid h-8 w-full flex-none touch-none place-items-center">
        <span className="h-1 w-10 rounded-full bg-control" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
    </section>
  );
}
