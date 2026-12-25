/**
 * Copies the public files to out/ and tells the browser about every module up front, so they load
 * together and not one after another. There is no bundling: the files that run are the ones in src/.
 * It also writes the service worker, which keeps a copy of the app on the device for use without signal.
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.resolve(ROOT, process.argv[2] ?? 'out');
const PUBLIC = ['index.html', 'manifest.webmanifest', 'privacy.html', 'stop.html', 'assets', 'src', 'vendor'];
/** Of no use without a connection, or never asked for by the page. */
const NOT_KEPT = ['stop.html', 'src/stop-reminders.js', 'src/service-worker.js', 'assets/fonts/OFL.txt'];
/** Not part of the app's own module graph. */
const NOT_PRELOADED = [
  'src/main.js',
  'src/service-worker.js',
  'src/legacy-redirect.js',
  'src/stop-reminders.js',
];
const MAIN_SCRIPT = '<script type="module" src="src/main.js"></script>';

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const entry of PUBLIC) await cp(path.join(ROOT, entry), path.join(OUT, entry), { recursive: true });

const files = await readdir(path.join(ROOT, 'src'), { recursive: true });
const modules = files
  .map((file) => `src/${file.split(path.sep).join('/')}`)
  .filter((file) => file.endsWith('.js') && !NOT_PRELOADED.includes(file))
  .sort();

const indexPath = path.join(OUT, 'index.html');
const page = await readFile(indexPath, 'utf8');
if (!page.includes(MAIN_SCRIPT)) throw new Error('index.html no longer has the main script tag');
const preloads = modules.map((file) => `<link rel="modulepreload" href="${file}" />`).join('\n    ');
const builtPage = page
  .replace(MAIN_SCRIPT, `${preloads}\n    ${MAIN_SCRIPT}`)
  .replace('<html ', '<html data-offline ');
await writeFile(indexPath, builtPage);

const entries = await readdir(OUT, { recursive: true, withFileTypes: true });
const kept = entries
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(OUT, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .filter((file) => !NOT_KEPT.includes(file))
  .sort();
const workerSource = await readFile(path.join(OUT, 'src/service-worker.js'), 'utf8');
await rm(path.join(OUT, 'src/service-worker.js'));
/** Changes whenever any file does, which is how devices learn that there is a new version. */
const hash = createHash('sha256').update(workerSource);
for (const file of kept) hash.update(file).update(await readFile(path.join(OUT, file)));
const settings = { version: hash.digest('hex').slice(0, 12), files: kept };
await writeFile(
  path.join(OUT, 'service-worker.js'),
  `const BUILD = ${JSON.stringify(settings)};\n${workerSource}`,
);

console.log(
  `Built ${OUT} with ${modules.length} preloaded modules, ${kept.length} files kept for offline use`,
);
