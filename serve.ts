// A pocket static server for game/ (Node 22, standard library only),
// so the entry can be played locally with no build step: `node
// serve.ts` puts game/ on http://localhost:8080. It hands out the
// MIME types a browser game needs, turns away any path that climbs
// out of game/, and otherwise does nothing clever — a development
// convenience, not a web server for the open internet.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const args = process.argv.slice(2);
const flagAt = args.indexOf('--port');
const requested = flagAt === -1 ? 8080 : Number(args[flagAt + 1]);
const port = Number.isInteger(requested) && requested > 0 && requested < 65536 ? requested : 8080;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function refuse(response, code, text) {
  response.writeHead(code);
  response.end(text);
}

function resolveTarget(rawPath) {
  const cleaned = normalize(rawPath);
  return resolve(join(rootDir, cleaned));
}

createServer((request, response) => {
  const incoming = new URL(request.url ?? '/', 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(incoming.pathname);
  } catch {
    refuse(response, 400, 'bad request');
    return;
  }
  if (pathname.endsWith('/')) {
    pathname += 'index.html';
  }
  const file = resolveTarget(pathname);
  const inside = file === rootDir || file.startsWith(rootDir + sep);
  if (!inside) {
    refuse(response, 403, 'forbidden');
    return;
  }
  let size;
  try {
    const info = statSync(file);
    if (!info.isFile()) {
      throw new Error('not a file');
    }
    size = info.size;
  } catch {
    refuse(response, 404, 'not found');
    return;
  }
  const type = CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  response.writeHead(200, {
    'content-type': type,
    'content-length': size,
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`game/ is on http://localhost:${port}`);
});
