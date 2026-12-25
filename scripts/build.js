/**
 * Copies the public files to out/ and tells the browser about every module up front, so they load
 * together and not one after another. There is no bundling: the files that run are the ones in src/.
 */
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'out');
const PUBLIC = ['index.html', 'privacy.html', 'stop.html', 'assets', 'src', 'vendor'];
/** Not part of the app's own module graph. */
const NOT_PRELOADED = ['src/main.js', 'src/legacy-redirect.js', 'src/stop-reminders.js'];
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
await writeFile(indexPath, page.replace(MAIN_SCRIPT, `${preloads}\n    ${MAIN_SCRIPT}`));

console.log(`Built out/ with ${modules.length} preloaded modules`);
