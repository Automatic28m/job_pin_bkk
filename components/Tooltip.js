'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { placeTooltip } from '@/lib/tooltip';

const HOVER_DELAY = 400;

/**
 * Names the button it wraps when a mouse rests on it or the keyboard focuses it.
 * The tip is drawn on the page body (or in its open dialog), so no panel clips it. Escape, a press or a scroll hides it.
 */
export function Tooltip({ label, side = 'bottom', children }) {
  const wrapper = useRef(null);
  const tip = useRef(null);
  const timer = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);

  const target = () => wrapper.current?.firstElementChild;
  // A button whose menu is open already shows what it does.
  const expanded = () => target()?.getAttribute('aria-expanded') === 'true';
  const show = (delay) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
    setPosition(null);
  };

  useLayoutEffect(() => {
    const anchor = target();
    if (!open || !anchor || !tip.current) return;
    setPosition(placeTooltip(anchor.getBoundingClientRect(), tip.current.getBoundingClientRect(), side, { width: window.innerWidth, height: window.innerHeight }));
  }, [open, side, label]);

  useEffect(() => {
    if (!open) return undefined;
    const escape = (event) => { if (event.key === 'Escape') hide(); };
    document.addEventListener('keydown', escape);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('wheel', hide, { passive: true });
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('keydown', escape);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('wheel', hide);
      window.removeEventListener('resize', hide);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <span
      ref={wrapper}
      className="contents"
      onPointerEnter={(event) => { if (event.pointerType === 'mouse' && !expanded()) show(HOVER_DELAY); }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') hide(); }}
      onFocus={(event) => { if (event.target.matches(':focus-visible') && !expanded()) show(0); }}
      onBlur={hide}
    >
      {children}
      {open && createPortal(
        <span ref={tip} aria-hidden data-tooltip data-side={position?.side ?? side} className="tooltip" style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}>
          {label}
        </span>,
        // A modal dialog sits above the page, so its buttons' tips go inside it.
        target()?.closest('dialog[open]') ?? document.body,
      )}
    </span>
  );
}
