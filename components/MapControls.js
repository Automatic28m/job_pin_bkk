'use client';

import { useEffect, useRef, useState } from 'react';
import { Expand, Minus, Plus } from 'lucide-react';
import { angleAround, directionName, normalizeBearing, snapToNorth } from '@/lib/camera';
import { MAP } from '@/lib/config';
import { Tooltip } from './Tooltip';

const readCamera = (map) => ({ bearing: map.getBearing(), pitch: map.getPitch() });

/** Follows the map on its own, so turning and tilting do not redraw the pins. */
function useCamera(map) {
  const [camera, setCamera] = useState(() => readCamera(map));
  useEffect(() => {
    const update = () => setCamera(readCamera(map));
    update();
    map.on('rotate', update);
    map.on('pitch', update);
    return () => { map.off('rotate', update); map.off('pitch', update); };
  }, [map]);
  return camera;
}

function Compass({ map, bearing }) {
  const drag = useRef(null);
  const pointer = (event) => ({ x: event.clientX, y: event.clientY });

  const start = (event) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const box = event.currentTarget.getBoundingClientRect();
    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    map.stop();
    drag.current = { centre, from: pointer(event), last: angleAround(centre, pointer(event)), bearing: map.getBearing(), active: true, moved: false };
  };
  const move = (event) => {
    const current = drag.current;
    if (!current?.active) return;
    const point = pointer(event);
    if (!current.moved && Math.hypot(point.x - current.from.x, point.y - current.from.y) < 4) return;
    current.moved = true;
    const angle = angleAround(current.centre, point);
    current.bearing -= normalizeBearing(angle - current.last);
    current.last = angle;
    map.setBearing(snapToNorth(current.bearing));
  };
  const end = () => { if (drag.current) drag.current.active = false; };
  const click = () => {
    // A drag also ends with a click, which must not turn the map back.
    const moved = drag.current?.moved;
    drag.current = null;
    if (!moved) map.easeTo({ bearing: 0, duration: 500 });
  };

  return (
    <Tooltip label="Drag to turn, click to face north" side="top">
      <button type="button" aria-label={`Face north. The map faces ${directionName(bearing)}.`} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={click} className="btn btn-icon relative touch-none">
        <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden className="absolute inset-0" style={{ transform: `rotate(${-bearing}deg)` }}>
          {Array.from({ length: 24 }, (_, index) => index * 15).filter((angle) => angle !== 0).map((angle) => (
            <line key={angle} x1="22" x2="22" y1="5" y2={angle % 90 === 0 ? 10 : 8} transform={`rotate(${angle} 22 22)`} stroke="currentColor" strokeWidth={angle % 90 === 0 ? 1.75 : 1} strokeLinecap="round" opacity={angle % 90 === 0 ? 0.9 : 0.45} />
          ))}
          <path d="M22 3.500 25.200 10.500H18.800Z" fill="var(--north)" />
        </svg>
        <span aria-hidden className="relative text-sm font-semibold">N</span>
      </button>
    </Tooltip>
  );
}

/** For a mouse or a trackpad whose browser does not report a two-finger twist. */
function TurnSlider({ map, bearing }) {
  const pointing = useRef(false);
  const value = Math.round(bearing);
  const change = (event) => {
    const next = Number(event.target.value);
    map.stop();
    // Snapping would trap the arrow keys at north.
    map.setBearing(pointing.current ? snapToNorth(next) : next);
  };
  return (
    <input
      type="range" min="-180" max="180" step="1" value={value} aria-label="Turn the map" aria-valuetext={`${Math.abs(value)} degrees, facing ${directionName(bearing)}`}
      onPointerDown={() => { pointing.current = true; }} onPointerUp={() => { pointing.current = false; }} onPointerCancel={() => { pointing.current = false; }}
      onChange={change} className="slider slider-turn ml-4 w-24 pointer-coarse:hidden"
    />
  );
}

export function MapControls({ map, children, style }) {
  const { bearing, pitch } = useCamera(map);
  const lastTilt = useRef(MAP.tilt.initial);
  const tilted = pitch > 0;

  const toggleTilt = () => {
    if (tilted) lastTilt.current = Math.max(pitch, MAP.tilt.min);
    map.easeTo({ pitch: tilted ? 0 : lastTilt.current, duration: 700 });
  };
  const reset = () => map.fitBounds(MAP.city.bounds, { bearing: 0, pitch: 0, padding: 12, duration: 900 });

  return (
    <div className="map-controls" style={style}>
      <div className="panel map-controls-layers flex flex-col !rounded-full">
        <Tooltip label={`Show all of ${MAP.city.name}`} side="left"><button type="button" aria-label={`Show all of ${MAP.city.name}`} onClick={reset} className="btn btn-icon"><Expand size={18} aria-hidden /></button></Tooltip>
        {children}
      </div>
      <div className="panel map-controls-zoom flex flex-col !rounded-full">
        <Tooltip label="Zoom in" side="left"><button type="button" aria-label="Zoom in" onClick={() => map.zoomIn()} className="btn btn-icon"><Plus size={18} aria-hidden /></button></Tooltip>
        <Tooltip label="Zoom out" side="left"><button type="button" aria-label="Zoom out" onClick={() => map.zoomOut()} className="btn btn-icon"><Minus size={18} aria-hidden /></button></Tooltip>
      </div>
      <div className="map-controls-view">
        <div className="panel map-controls-tilt flex items-center !rounded-full">
          <Tooltip label={tilted ? 'Switch to 2D' : 'Switch to 3D'} side="top"><button type="button" aria-label={tilted ? 'Switch to 2D' : 'Switch to 3D'} onClick={toggleTilt} className="btn btn-icon font-semibold">{tilted ? '2D' : '3D'}</button></Tooltip>
          {tilted && (
            <input
              type="range" min={MAP.tilt.min} max={MAP.tilt.max} step="1" value={Math.round(pitch)} aria-label="Tilt" aria-valuetext={`${Math.round(pitch)} degrees`}
              onChange={(event) => { map.stop(); map.setPitch(Number(event.target.value)); }} className="slider slider-tilt"
            />
          )}
        </div>
        <div className="panel map-controls-compass flex items-center !rounded-full">
          <TurnSlider map={map} bearing={bearing} />
          <Compass map={map} bearing={bearing} />
        </div>
      </div>
    </div>
  );
}
