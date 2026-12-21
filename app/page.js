'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { BottomSheet } from '@/components/BottomSheet';
import { Filters, NoResults, listedJobs, useJobFilters } from '@/components/Filters';
import { JobDetail } from '@/components/JobDetail';
import { JobList } from '@/components/JobList';
import { useTracking } from '@/components/TrackingProvider';
import { useMediaQuery } from '@/components/useMediaQuery';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });
const go = (url) => window.history.pushState(null, '', url);

function MapPage() {
  const params = useSearchParams();
  const { setHome } = useTracking();
  const controls = useJobFilters();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [snap, setSnap] = useState('half');
  const job = listedJobs.find(({ id }) => id === params.get('job')) ?? null;
  const picking = params.get('pick') === 'home';

  const select = useCallback((id) => { go(`/?job=${id}`); setSnap('half'); }, []);
  const close = useCallback(() => go('/'), []);
  const pick = useCallback((point) => { setHome(point); go('/'); }, [setHome]);
  useEffect(() => { if (picking) setSnap('peek'); }, [picking]);

  const hasJob = Boolean(job);
  const padding = useMemo(() => (
    desktop
      ? { top: 72, bottom: 16, left: 392, right: hasJob ? 424 : 16 }
      : { top: 16, bottom: snap === 'peek' ? 220 : Math.round(window.innerHeight * 0.52) + 72, left: 0, right: 64 }
  ), [desktop, hasJob, snap]);

  // A selected job stays on the map even when the filters hide it from the list.
  const mapped = useMemo(() => (job && !controls.visible.includes(job) ? [...controls.visible, job] : controls.visible), [controls.visible, job]);

  if (desktop === null) return null;

  const list = (
    <>
      <p aria-live="polite" className="px-2 pt-3 pb-1 text-xs text-muted">{controls.visible.length} {controls.visible.length === 1 ? 'job' : 'jobs'}</p>
      {controls.visible.length > 0 ? <JobList jobs={controls.visible} selectedId={job?.id} onSelect={select} /> : <NoResults onReset={controls.reset} />}
    </>
  );
  const detail = job && <JobDetail job={job} onClose={close} />;

  return (
    <main className="fixed inset-0">
      <h1 className="sr-only">Job map</h1>
      <MapView jobs={mapped} selectedId={job?.id} onSelect={select} picking={picking} onPick={pick} padding={padding} />
      {picking && (
        <div role="status" className="panel absolute top-3 left-1/2 z-30 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-3 px-4 py-2 text-sm lg:top-20">
          Tap the map to set your home.
          <button type="button" onClick={close} className="btn">Cancel</button>
        </div>
      )}
      {desktop ? (
        <>
          <section aria-label="Job list" className="panel panel-read absolute top-20 bottom-4 left-4 z-10 flex w-[360px] flex-col p-4">
            <Filters controls={controls} />
            <div className="-mr-2 min-h-0 flex-1 overflow-y-auto pr-2">{list}</div>
          </section>
          {detail && <section aria-label="Job details" key={job.id} className="panel panel-read absolute top-20 right-4 bottom-4 z-10 w-[400px] overflow-hidden"><div className="h-full overflow-y-auto p-5">{detail}</div></section>}
        </>
      ) : (
        <BottomSheet key={job?.id ?? 'list'} snap={snap} onSnap={setSnap} label={job ? 'Job details' : 'Job list'}>
          {detail || <><Filters controls={controls} />{list}</>}
        </BottomSheet>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><MapPage /></Suspense>;
}
