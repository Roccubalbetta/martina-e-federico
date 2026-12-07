// Local static server for site/, with the same headers as production (site/vercel.json).
// --port <n>   default 4317
// --example    serve config.example.js as config.js (tests never see real data)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const args = process.argv.slice(2);
const flag = args.indexOf('--port');
const port = flag >= 0 ? Number(args[flag + 1]) : Number(process.env.PORT) || 4317;
const example = args.includes('--example');
const headers = Object.fromEntries(
  JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).headers[0].headers.map(h => [h.key, h.value]));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

createServer(async (request, response) => {
  try {
    let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path === '/') path = '/index.html';
    if (example && path === '/config.js') path = '/config.example.js';
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || basename(file).startsWith('.') || basename(file) === 'vercel.json') throw new Error('blocked');
    const body = await readFile(file);
    response.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body);
  } catch {
    response.writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Non trovato');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
