/**
 * npm start : serveur de développement local.
 * registry.json est recalculé à chaque demande : il suffit de recharger la page
 * pour voir une nouvelle application ou une nouvelle dépendance.
 */
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { scanRepository } from './lib/scan.js';

const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 8080);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

const server = createServer(async (request, response) => {
  const send = (status, type, body, headers = {}) => {
    response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
    response.end(body);
  };
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname === '/registry.json') {
      send(200, MIME['.json'], JSON.stringify(await scanRepository(root)));
      return;
    }
    let file = path.join(root, decodeURIComponent(pathname));
    if (file !== root && !file.startsWith(root + path.sep)) {
      send(403, 'text/plain; charset=utf-8', 'Accès refusé');
      return;
    }
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) {
        send(301, 'text/plain', '', { Location: `${pathname}/` });
        return;
      }
      file = path.join(file, 'index.html');
    }
    send(200, MIME[path.extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch (error) {
    const missing = error.code === 'ENOENT';
    if (!missing) console.error(error);
    send(missing ? 404 : 500, 'text/plain; charset=utf-8', missing ? 'Introuvable' : 'Erreur du serveur');
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Atelier ouvert sur http://localhost:${port}/`));
