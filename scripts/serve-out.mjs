// Serves the built site from out/ on this computer only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../out/', import.meta.url));
const port = Number(process.env.PORT ?? 4173);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

createServer(async (request, response) => {
  let path;
  try { path = normalize(join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname))); } catch { response.writeHead(400).end(); return; }
  if (!path.startsWith(root)) { response.writeHead(403).end(); return; }
  if (path.endsWith(sep)) path = join(path, 'index.html');
  try {
    const body = await readFile(path);
    response.writeHead(200, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    const body = await readFile(join(root, '404.html')).catch(() => 'Not found');
    response.writeHead(404, { 'Content-Type': types['.html'] }).end(body);
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
