/** npm start : lance le serveur local. */
import path from 'node:path';
import { createAtelierServer } from './lib/server.js';

const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 8080);

createAtelierServer({ root }).listen(port, '127.0.0.1', () => console.log(`Atelier ouvert sur http://localhost:${port}/`));
