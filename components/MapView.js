'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { House, LoaderCircle, LocateFixed, RotateCw } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { addBuildings, showBuildings } from '@/lib/buildings';
import { flatPixel } from '@/lib/camera';
import { MAP, STATUS_LABELS } from '@/lib/config';
import { clusterGroups, groupByLocation } from '@/lib/geo';
import { getStatus, initials } from '@/lib/jobs';
import { applyDarkMap } from '@/lib/map-theme';
import { drawTransit, loadLogos } from '@/lib/transit-map';
import { Salary } from './Badges';
import { MapControls } from './MapControls';
import { useTracking } from './TrackingProvider';
import { TransitControl, transitIds, useTransit } from './Transit';
import { useTrackpadTwist } from './useTrackpadTwist';
import { Tooltip } from './Tooltip';

setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');

function MapMarker({ map, lat, lng, raised, children }) {
  const [element] = useState(() => document.createElement('div'));
  useEffect(() => {
    const marker = new Marker({ element }).setLngLat([lng, lat]).addTo(map);
    return () => marker.remove();
  }, [map, element, lat, lng]);
  useEffect(() => { element.className = `maplibregl-marker hover:z-30 focus-within:z-30 ${raised ? 'z-20' : 'z-10'}`; }, [element, raised]);
  // In 3D the pin stands above its point on a stem. It always faces the viewer.
  return createPortal(<div className="pin">{children}<span aria-hidden className="pin-stem" /></div>, element);
}

function Pin({ cluster, selectedId, applications, onSelect, onOpen, expanded }) {
  const { jobs, groups } = cluster;
  const selected = jobs.some((job) => job.id === selectedId);
  const approximate = groups.every((group) => group.precision === 'approximate');
  const single = jobs.length === 1 ? jobs[0] : null;
  const status = single && getStatus(single, applications);
  const label = single
    ? `${single.title}, ${single.company.name}, ${STATUS_LABELS[status]}${approximate ? ', approximate location' : ''}`
    : `${jobs.length} jobs ${groups.length === 1 ? 'at' : 'near'} ${jobs[0].location.label}`;

  return (
    <div className="group relative">
      <button
        type="button"
        aria-label={label}
        aria-pressed={single ? selected : undefined}
        aria-expanded={groups.length === 1 && !single ? expanded : undefined}
        onClick={(event) => { event.stopPropagation(); if (single) onSelect(single.id); else onOpen(cluster); }}
        className={`relative grid place-items-center rounded-full border-2 text-xs font-semibold shadow-lg transition-all duration-150 ${selected ? 'size-12' : 'size-11'} ${approximate ? 'border-dashed border-primary bg-surface text-primary' : 'border-[var(--pin-ring)] bg-primary text-on-primary'} ${selected ? 'ring-4 ring-primary/35' : ''}`}
      >
        {groups.length === 1 ? initials(jobs[0].company.name) : jobs.length}
        {groups.length === 1 && jobs.length > 1 && <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-text text-[11px] text-bg">{jobs.length}</span>}
        {single && status !== 'saved' && <span className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-surface" style={{ background: `var(--status-${status})` }} />}
      </button>
      {single && (
        <div aria-hidden className="pointer-events-none absolute bottom-full left-1/2 mb-2 panel panel-read hidden w-56 -translate-x-1/2 !rounded-2xl p-3 text-left text-text group-focus-within:block group-hover:block">
          <p className="text-sm leading-snug font-semibold">{single.title}</p>
          <p className="text-xs text-muted">{single.company.name}</p>
          <Salary salary={single.salary} className="mt-1 text-sm" />
          {approximate && <p className="text-xs text-muted">Approximate location</p>}
        </div>
      )}
    </div>
  );
}

export default function MapView({ jobs, selectedId, onSelect, picking, onPick, padding }) {
  const { applications, home } = useTracking();
  const { resolvedTheme } = useTheme();
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [state, setState] = useState('loading'); // loading, slow, ready or failed
  const failed = state === 'failed';
  const [attempt, setAttempt] = useState(0);
  const [clusters, setClusters] = useState([]);
  const [openKey, setOpenKey] = useState(null);
  const groups = useMemo(() => groupByLocation(jobs), [jobs]);
  const style = MAP.styles[resolvedTheme === 'dark' ? 'dark' : 'light'];
  const initial = useRef({ groups, style, padding });
  const currentStyle = useRef(null);
  const [styleReady, setStyleReady] = useState(false);
  const transit = useTransit();
  const [drawnLines, setDrawnLines] = useState(0);
  const [tilted, setTilted] = useState(false);
  useTrackpadTwist(map);

  const fit = useCallback((target, members, animate = true) => {
    if (members.length === 0) return;
    const lngs = members.map((group) => group.lng);
    const lats = members.map((group) => group.lat);
    target.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 56, maxZoom: 16, bearing: target.getBearing(), duration: animate ? 600 : 0 });
  }, []);

  useEffect(() => {
    let instance;
    let loaded = false;
    setState('loading');
    const slow = setTimeout(() => setState((current) => (current === 'loading' ? 'slow' : current)), 8000);
    const fail = () => { if (!loaded) setState('failed'); };
    try {
      instance = new MapLibreMap({
        container: container.current,
        style: initial.current.style,
        center: MAP.center,
        zoom: MAP.zoom,
        minZoom: MAP.minZoom,
        maxZoom: MAP.maxZoom,
        attributionControl: { compact: true },
        maxPitch: MAP.tilt.max,
        dragRotate: { around: 'pointer' },
        pitchWithRotate: false, // turning must not leave 2D by accident; the tilt has its own control
      });
    } catch { clearTimeout(slow); setState('failed'); return undefined; }
    currentStyle.current = initial.current.style;
    instance.setPadding(initial.current.padding);
    fit(instance, initial.current.groups, false);
    instance.on('error', fail);
    instance.on('style.load', () => {
      loaded = true;
      const dark = currentStyle.current === MAP.styles.dark;
      if (dark) applyDarkMap(instance);
      addBuildings(instance, dark ? 'dark' : 'light', instance.getPitch() > 0);
      setStyleReady(true);
    });
    // The first drawn tile is enough to use the map; 'load' would wait for every tile.
    const onTile = (event) => {
      if (!event.tile) return;
      setState('ready');
      instance.off('sourcedata', onTile);
    };
    instance.on('sourcedata', onTile);
    instance.on('pitch', () => setTilted(instance.getPitch() > 0));
    setTilted(false);
    setMap(instance);
    return () => { clearTimeout(slow); setMap(null); setStyleReady(false); instance.remove(); };
  }, [attempt, fit]);

  useEffect(() => {
    initial.current.style = style;
    if (map && currentStyle.current !== style) {
      currentStyle.current = style;
      setStyleReady(false);
      map.setStyle(style, { diff: false });
    }
  }, [map, style]);

  useEffect(() => { if (map && styleReady) showBuildings(map, tilted); }, [map, styleReady, tilted]);

  // A new style removes every added layer, so the lines are drawn again after each one loads.
  useEffect(() => {
    if (!map || !styleReady) { setDrawnLines(0); return undefined; }
    let active = true;
    loadLogos(transitIds).then((images) => {
      if (!active) return;
      drawTransit(map, transit.visible, currentStyle.current === MAP.styles.dark ? 'dark' : 'light', images);
      setDrawnLines(transit.visible.length);
    });
    return () => { active = false; };
  }, [map, styleReady, transit.visible]);

  useEffect(() => {
    initial.current.padding = padding;
    map?.easeTo({ padding, duration: 200 });
  }, [map, padding]);

  useEffect(() => {
    if (!map) return undefined;
    const update = () => setClusters(clusterGroups(groups, (group) => flatPixel(group, map.getZoom())));
    const close = () => setOpenKey(null);
    update();
    map.on('zoomend', update);
    map.on('click', close);
    return () => { map.off('zoomend', update); map.off('click', close); };
  }, [map, groups]);

  const selectedGroup = groups.find((group) => group.jobs.some((job) => job.id === selectedId));
  const focusSelected = () => {
    if (map && selectedGroup) map.easeTo({ center: [selectedGroup.lng, selectedGroup.lat], zoom: Math.max(map.getZoom(), 14), padding: initial.current.padding, duration: 600 });
  };

  useEffect(focusSelected, [map, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps -- move only when the selection changes

  useEffect(() => {
    if (!map || !picking) return undefined;
    const canvas = map.getCanvas();
    const pick = ({ lngLat }) => onPick({ lat: lngLat.lat, lng: lngLat.lng });
    canvas.style.cursor = 'crosshair';
    map.on('click', pick);
    return () => { canvas.style.cursor = ''; map.off('click', pick); };
  }, [map, picking, onPick]);

  const open = (cluster) => {
    if (cluster.groups.length === 1) setOpenKey(openKey === cluster.key ? null : cluster.key);
    else fit(map, cluster.groups);
  };

  return (
    <div className="absolute inset-0 isolate" data-map-state={state} data-map-tilted={tilted} data-transit-lines={drawnLines} style={{ '--attribution-right': `${padding.right > 100 ? padding.right : 0}px`, '--attribution-bottom': `${padding.bottom > 100 ? padding.bottom - 8 : 0}px` }}>
      <div ref={container} className="size-full bg-bg" aria-label="Map of jobs in Bangkok" role="region" />
      {map && !failed && clusters.map((cluster) => (
        <MapMarker key={cluster.key} map={map} lat={cluster.lat} lng={cluster.lng} raised={openKey === cluster.key || cluster.jobs.some((job) => job.id === selectedId)}>
          <Pin cluster={cluster} selectedId={selectedId} applications={applications} onSelect={onSelect} onOpen={open} expanded={openKey === cluster.key} />
          {openKey === cluster.key && (
            <div className="absolute bottom-full left-1/2 panel panel-read mb-2 w-60 -translate-x-1/2 !rounded-2xl p-2 text-text">
              <p className="px-2 pt-1 pb-1 text-xs text-muted">{cluster.jobs.length} jobs at {cluster.jobs[0].company.name}</p>
              {cluster.jobs.map((job) => (
                <button key={job.id} type="button" onClick={(event) => { event.stopPropagation(); setOpenKey(null); onSelect(job.id); }} className="block min-h-11 w-full rounded-lg px-2 text-left text-sm font-medium hover:bg-hover">{job.title}</button>
              ))}
            </div>
          )}
        </MapMarker>
      ))}
      {map && !failed && home && (
        <MapMarker map={map} lat={home.lat} lng={home.lng}>
          <span role="img" aria-label="Home" className="grid size-9 place-items-center rounded-full border-2 border-surface bg-text text-bg shadow-lg"><House size={16} aria-hidden /></span>
        </MapMarker>
      )}
      {map && !failed && (
        <MapControls map={map} style={{ marginRight: padding.right > 100 ? padding.right : 0, '--controls-top': picking ? '80px' : '12px', '--controls-bottom': `${padding.bottom + 28}px` }}>
          {selectedGroup && <Tooltip label="Show the selected job" side="left"><button type="button" aria-label="Show the selected job on the map" onClick={focusSelected} className="btn btn-icon"><LocateFixed size={18} aria-hidden /></button></Tooltip>}
          <TransitControl prefs={transit.prefs} change={transit.change} />
        </MapControls>
      )}
      {(state === 'loading' || state === 'slow') && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center" style={{ paddingTop: padding.top, paddingBottom: padding.bottom, paddingLeft: padding.left, paddingRight: padding.right }}>
          <p role="status" className="panel z-10 flex items-center gap-2 px-4 py-2 text-sm">
            <LoaderCircle size={16} aria-hidden className="animate-spin" />
            {state === 'slow' ? 'Still loading the map. You can use the job list now.' : 'Loading map'}
          </p>
        </div>
      )}
      {failed && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-bg p-6 text-center" style={{ paddingBottom: padding.bottom, paddingLeft: padding.left }}>
          <div>
            <p className="font-semibold">The map could not load.</p>
            <p className="mt-1 text-sm text-muted">The job list still works. Check your connection and try again.</p>
            <button type="button" onClick={() => setAttempt(attempt + 1)} className="btn btn-primary mt-4"><RotateCw size={16} aria-hidden /> Try again</button>
          </div>
        </div>
      )}
    </div>
  );
}
