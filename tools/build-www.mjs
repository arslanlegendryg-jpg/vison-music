/* Copy the web app files into www/ for the Android app (Capacitor). */
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'www');

await rm(out, { recursive: true, force: true });
await mkdir(join(out, 'icons'), { recursive: true });

for (const file of ['index.html', 'styles.css', 'app.js', 'manifest.webmanifest']) {
  await cp(join(root, file), join(out, file));
}
await cp(join(root, 'icons'), join(out, 'icons'), { recursive: true });

console.log('www/ is ready');
