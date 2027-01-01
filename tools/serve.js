/**
 * npm start : lance le serveur local, qui fournit les pages et les API.
 * Variables facultatives : PORT (8080) et DATA_DIR (dossier data/).
 */
import path from 'node:path';
import { createAtelierServer } from './lib/server.js';

const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 8080);
const dataFolder = path.resolve(root, process.env.DATA_DIR ?? 'data');

createAtelierServer({ root, dataFolder }).listen(port, '127.0.0.1', () => {
  console.log(`Atelier ouvert sur http://localhost:${port}/`);
  console.log(`Données enregistrées dans ${dataFolder}`);
});
