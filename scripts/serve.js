/** A small static server for local work and tests: `npm start`, then open the address it prints. */
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

/** Pass a folder to serve that one, such as `node scripts/serve.js out` for the built app. */
const ROOT = path.resolve(import.meta.dirname, '..', process.argv[2] ?? '');
const PORT = Number(process.env.PORT) || 4173;
/** The live site's security headers, so local work and the tests meet the same limits. */
const { headers } = JSON.parse(await readFile(path.join(import.meta.dirname, '../vercel.json'), 'utf8'));
const SECURITY = Object.fromEntries(headers[0].headers.map(({ key, value }) => [key, value]));
const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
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
  response.writeHead(200, { ...SECURITY, 'content-type': type, 'cache-control': 'no-store' });
  createReadStream(file).pipe(response);
}

createServer((request, response) => {
  handle(request, response).catch(() => response.writeHead(400).end('Bad request'));
}).listen(PORT, 'localhost', () => console.log(`Strength Coach is at http://localhost:${PORT}`));
