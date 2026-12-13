import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

export async function createPreviewServer(devBuild) {
  const directory = resolve(fileURLToPath(new URL(devBuild ? '../dist-dev/' : '../dist/', import.meta.url)));
  await stat(resolve(directory, 'index.html'));
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = resolve(
        directory,
        '.' + decodeURIComponent(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname),
      );
      const type = types[extname(path)];
      if (!path.startsWith(directory + sep) || !type || !(await stat(path)).isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
      createReadStream(path)
        .on('error', () => response.destroy())
        .pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.BLOODLINES_PORT || 8002);
  const server = await createPreviewServer(process.argv.includes('--dev'));
  server.listen(port, '127.0.0.1', () => {
    console.log(`Bloodlines · http://127.0.0.1:${port}/`);
  });
}
