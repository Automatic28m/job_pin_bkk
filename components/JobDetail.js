'use client';

import { useId, useState } from 'react';
import { ExternalLink, Navigation, TrainFront, X } from 'lucide-react';
import { FIT_HINTS } from '@/lib/config';
import { isMapped } from '@/lib/geo';
import { describeAge, getFreshness } from '@/lib/freshness';
import { formatExperience, formatSalary, getFit } from '@/lib/jobs';
import { Avatar, FitBadge, FreshnessBadge, Salary } from './Badges';
import { Commute } from './Commute';
import { Place } from './JobList';
import { StatusSelect } from './StatusSelect';
import { useTracking } from './TrackingProvider';
import { NearestStation } from './Transit';
import { useToday } from './useToday';
import { Tooltip } from './Tooltip';

const formatDate = (value) => new Date(`${value}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Section({ title, note, children }) {
  return (
    <section className="border-t border-divider py-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      <div className="mt-2 space-y-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Source({ url, confidence }) {
  if (!url && !confidence) return null;
  return (
    <span className="block text-xs text-muted">
      {confidence && `${confidence[0].toUpperCase()}${confidence.slice(1)} confidence`}
      {confidence && url && ' · '}
      {url && <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2">Source</a>}
    </span>
  );
}

function Tracking({ job }) {
  const { applications, save } = useTracking();
  const record = applications[job.id];
  const [notes, setNotes] = useState(record?.notes ?? '');
  const notesId = useId();
  const dates = [['appliedOn', 'Applied on', 'date'], ['interviewAt', 'Interview', 'datetime-local'], ['followUpOn', 'Follow up on', 'date']];

  return (
    <Section title="My application" note="Saved only in this browser.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {dates.map(([key, label, type]) => (
          <label key={key} className="block text-xs font-medium text-muted">
            {label}
            <input type={type} value={record?.[key] ?? ''} onChange={(event) => save(job.id, { [key]: event.target.value || null })} className="field mt-1" />
          </label>
        ))}
      </div>
      <div>
        <label htmlFor={notesId} className="text-xs font-medium text-muted">Notes</label>
        <textarea id={notesId} rows={3} value={notes} onChange={(event) => { setNotes(event.target.value); save(job.id, { notes: event.target.value }); }} placeholder="Contacts, questions, impressions" className="field mt-1" />
      </div>
    </Section>
  );
}

export function JobDetail({ job, onClose }) {
  const { home, ready } = useTracking();
  const { company, experience, location, salary } = job;
  const estimated = salary.origin === 'research' && formatSalary(salary).label;
  const today = useToday();
  const freshness = today && getFreshness(job, { today });

  return (
    <article aria-label={`${job.title} at ${company.name}`}>
      <header className="flex items-start gap-3 pb-4">
        <Avatar name={company.name} size={48} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-semibold">{job.title}</h2>
          <p className="text-sm text-muted">{company.name}</p>
        </div>
        <Tooltip label="Close"><button type="button" onClick={onClose} aria-label="Close details" className="btn btn-icon -mt-1 -mr-1"><X size={18} aria-hidden /></button></Tooltip>
      </header>

      <div className="space-y-3 pb-4">
        <Salary salary={salary} className="text-xl" />
        <Place job={job} home={home} />
        <NearestStation job={job} />
        {freshness && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <FreshnessBadge level={freshness.level} />
            <span>{describeAge(freshness)}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <StatusSelect job={job} />
          <FitBadge fit={getFit(job)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={job.sourceUrl} target="_blank" rel="noreferrer" className="btn btn-primary"><ExternalLink size={16} aria-hidden /> Open posting</a>
          {isMapped(job) && <a href={`https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`} target="_blank" rel="noreferrer" className="btn"><Navigation size={16} aria-hidden /> Directions</a>}
        </div>
      </div>

      <Section title="From the posting" note={`Updated ${formatDate(job.postedUpdatedAt)} · Checked ${formatDate(job.checkedAt)}`}>
        <p>{job.summary}</p>
        <dl className="space-y-3">
          <Fact label="Salary in the posting">{salary.origin === 'posting' ? formatSalary(salary).text : salary.postedText ?? 'Not stated'}</Fact>
          <Fact label="Experience">
            {formatExperience(experience)}{experience.field && ` · ${experience.field}`}
            <span className="block text-xs text-muted">{FIT_HINTS[getFit(job)]}</span>
          </Fact>
          <Fact label="English">{job.english ?? 'Not stated'}</Fact>
          <Fact label="Category">{job.category}</Fact>
          {location.stations.length > 0 && (
            <Fact label="Nearby stations">
              {location.stations.map((station) => <span key={station.name} className="flex items-center gap-1.5"><TrainFront size={14} aria-hidden className="text-muted" /> {station.line} {station.name} · {station.meters} m</span>)}
            </Fact>
          )}
          {job.tags.length > 0 && <Fact label="Good to know">{job.tags.join(' · ')}</Fact>}
        </dl>
        <div>
          <h4 className="text-xs text-muted">Qualifications</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">{job.qualifications.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
        <div>
          <h4 className="text-xs text-muted">Company</h4>
          <p>{company.description}</p>
          {company.website && <a href={company.website} target="_blank" rel="noreferrer" className="text-xs underline underline-offset-2">Company website</a>}
          {company.size.origin === 'posting' && <p className="mt-2"><span className="block text-xs text-muted">Company size</span>{company.size.text}</p>}
        </div>
      </Section>

      <Section title="From research" note="Not stated by the employer. Check before you rely on it.">
        <dl className="space-y-3">
          {estimated && (
            <Fact label="Estimated salary per month">
              <span className="tabular-nums">{formatSalary(salary).text}</span>
              <span className="block text-xs text-muted">{salary.basis}</span>
              <Source url={salary.sourceUrl} confidence={salary.confidence} />
            </Fact>
          )}
          {!estimated && salary.basis && <Fact label="Salary comparison">{salary.basis}<Source url={salary.sourceUrl} /></Fact>}
          {company.size.origin === 'research' && <Fact label="Company size">{company.size.text ?? 'Not found'}<Source url={company.size.sourceUrl} confidence={company.size.confidence} /></Fact>}
          {location.note && <Fact label={location.precision === 'approximate' ? 'Approximate location' : 'Location'}>{location.note}</Fact>}
          {!estimated && !salary.basis && company.size.origin !== 'research' && !location.note && <p className="text-muted">No extra information.</p>}
        </dl>
      </Section>

      {ready && <Commute job={job} />}

      {ready && <Tracking key={job.id} job={job} />}

      <details className="border-t border-divider py-4 text-sm">
        <summary className="min-h-11 content-center font-semibold">Original posting text</summary>
        <div lang={job.originalText.language} className="space-y-3 pt-2 leading-relaxed whitespace-pre-line">
          <p>{job.originalText.description}</p>
          <ul className="list-disc space-y-1 pl-5">{job.originalText.qualifications.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </div>
      </details>
    </article>
  );
}
