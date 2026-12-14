import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { cp, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const devBuild = process.argv[2] === '--dev';
const dist = join(root, devBuild ? 'dist-dev' : 'dist');
const staging = await mkdtemp(join(root, '.bloodlines-build-'));
const output = join(staging, 'output');
const previous = join(staging, 'previous');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
let hasPrevious = false;
let published = false;

try {
  execFileSync(process.execPath, [tsc, '--project', 'tsconfig.json', '--outDir', output], {
    cwd: root,
    stdio: 'inherit',
  });
  await cp(join(root, 'public'), output, { recursive: true });
  if (devBuild) {
    await cp(join(root, 'docs', 'balance'), join(output, 'balance'), { recursive: true });
    const previews = join(root, 'temp');
    if (existsSync(previews)) {
      await cp(previews, join(output, 'temp'), {
        recursive: true,
        filter: (path) => {
          const entry = lstatSync(path);
          return entry.isDirectory() || (entry.isFile() && /\.(html|css|js)$/.test(path));
        },
      });
    }
    await writeFile(join(output, 'src', 'build-info.js'), 'export const devBuild = true;\n');
  }

  try {
    await rename(dist, previous);
    hasPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  await rename(output, dist);
  published = true;
} finally {
  if (hasPrevious && !published) await rename(previous, dist);
  await rm(staging, { recursive: true, force: true });
}
