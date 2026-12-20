// The map library loads its worker by URL, so the worker files must be served as static files.
import { copyFile, mkdir } from 'node:fs/promises';

const from = new URL('../node_modules/maplibre-gl/dist/', import.meta.url);
const to = new URL('../public/maplibre/', import.meta.url);

await mkdir(to, { recursive: true });
await Promise.all(['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs'].map((file) => copyFile(new URL(file, from), new URL(file, to))));
