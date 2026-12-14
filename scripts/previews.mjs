import { existsSync } from 'node:fs';
import { cp, lstat, mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Keep links shared during playtests working while their previews exist.
const bookmarks = [
  ['balance', '../temp/analysis/progression/'],
  ['temp/objectives', '../mockups/objectives/'],
];

export async function publishPreviews(root, output) {
  const source = join(root, 'temp');
  if (!existsSync(source)) return;
  const dest = join(output, 'temp');
  const sections = [];
  for (const category of ['mockups', 'analysis']) {
    const directory = join(source, category);
    if (!existsSync(directory)) continue;
    const items = [];
    const folders = await readdir(directory, { withFileTypes: true });
    for (const folder of folders) {
      const slug = folder.name,
        src = join(directory, slug);
      if (!folder.isDirectory() || !/^[a-z0-9-]+$/.test(slug) || !existsSync(join(src, 'index.html')))
        continue;
      await cp(src, join(dest, category, slug), {
        recursive: true,
        filter: async (path) => {
          const entry = await lstat(path);
          return entry.isDirectory() || (entry.isFile() && /\.(html|css|js)$/.test(path));
        },
      });
      items.push('<a href="./' + category + '/' + slug + '/">' + slug.replaceAll('-', ' ') + ' →</a>');
    }
    if (items.length) sections.push('<h2>' + category + '</h2>' + items.sort().join(''));
  }
  if (!sections.length) return;
  await writeFile(
    join(dest, 'index.html'),
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Temporary previews · Bloodlines</title><link rel="stylesheet" href="../style.css">
<style>main{width:min(28rem,92%);margin:2rem auto}h2{margin-top:1.2rem}h2,a{text-transform:capitalize}a{display:block;color:var(--forest);padding:.8rem 0}main a+a{border-top:1px solid var(--line)}</style></head>
<body><main><a href="../">‹ Bloodlines</a><h1>Temporary previews</h1>${sections.join('')}</main></body></html>`,
  );
  for (const [old, target] of bookmarks) {
    const path = join(output, old);
    if (!existsSync(join(path, target, 'index.html'))) continue;
    await mkdir(path, { recursive: true });
    await writeFile(
      join(path, 'index.html'),
      `<!doctype html><meta charset="utf-8"><title>Bloodlines</title>
<a href="${target}">Open preview</a>
<script>location.replace(document.querySelector('a').href+location.search+location.hash)</script>`,
    );
  }
}
