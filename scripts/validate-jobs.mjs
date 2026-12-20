import { readFile } from 'node:fs/promises';
import { validateJobs } from '../lib/validate-jobs.js';

const jobs = JSON.parse(await readFile(new URL('../data/jobs.json', import.meta.url), 'utf8'));
const errors = validateJobs(jobs);

if (errors.length > 0) {
  console.error(`data/jobs.json has ${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`data/jobs.json is valid (${jobs.length} jobs).`);
