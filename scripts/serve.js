/** A small static server for local work and tests: `npm start`, then open the address it prints. */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PORT = Number(process.env.PORT) || 4173;
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

async function handle(request, response) {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = path.join(ROOT, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const type = TYPES[path.extname(file)];
  const isServable = type && file.startsWith(ROOT + path.sep);
  const info = isServable && (await stat(file).catch(() => null));
  if (!info?.isFile()) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  createReadStream(file).pipe(response);
}

createServer((request, response) => {
  handle(request, response).catch(() => response.writeHead(400).end('Bad request'));
}).listen(PORT, () => console.log(`Strength Coach is at http://localhost:${PORT}`));
