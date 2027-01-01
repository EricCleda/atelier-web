import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Collections enregistrées dans <dossier>/<application>/<collection>.json. */
export class JsonStore {
  #folder;
  #queue = Promise.resolve();

  /** @param {string} folder Dossier des données */
  constructor(folder) {
    this.#folder = folder;
  }

  /** @returns {Promise<{id: string}[]>} Liste vide si rien n'a encore été enregistré */
  async read(appId, collection) {
    const file = this.#file(appId, collection);
    let text;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    // Un fichier abîmé doit provoquer une erreur : le croire vide le ferait écraser.
    const items = JSON.parse(text);
    if (!Array.isArray(items)) throw new Error(`${file} doit contenir une liste`);
    return items;
  }

  /**
   * Modifie une collection. Les modifications passent une par une, pour que deux
   * demandes simultanées ne s'écrasent pas.
   * @param {(items: {id: string}[]) => {id: string}[]} change Peut lever une erreur pour tout annuler
   */
  update(appId, collection, change) {
    return this.#enqueue(async () => this.#write(appId, collection, change(await this.read(appId, collection))));
  }

  /**
   * Remplace des collections entières. L'ancien fichier, même abîmé, est gardé
   * sous le nom <collection>.json.bak.
   * @param {Record<string, {id: string}[]>} collections
   */
  replace(appId, collections) {
    return this.#enqueue(async () => {
      for (const [collection, items] of Object.entries(collections)) {
        const file = this.#file(appId, collection);
        await copyFile(file, `${file}.bak`).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        });
        await this.#write(appId, collection, items);
      }
    });
  }

  #enqueue(task) {
    const result = this.#queue.then(task);
    this.#queue = result.catch(() => {});
    return result;
  }

  async #write(appId, collection, items) {
    const file = this.#file(appId, collection);
    await mkdir(path.dirname(file), { recursive: true });
    // Écrire à côté puis renommer évite un fichier tronqué en cas d'arrêt brutal.
    await writeFile(`${file}.tmp`, `${JSON.stringify(items, null, 2)}\n`);
    await rename(`${file}.tmp`, file);
  }

  #file(appId, collection) {
    return path.join(this.#folder, appId, `${collection}.json`);
  }
}
