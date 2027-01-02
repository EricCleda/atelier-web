/**
 * Envoie sur GitHub les données d'une application, quand Git suit son dossier.
 * Git s'exécute avec l'identité et les droits déjà configurés sur la machine.
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { Problem } from './problem.js';

const run = promisify(execFile);

/** @param {{root: string, dataFolder: string}} options */
export function createPublication({ root, dataFolder }) {
  const git = async (...args) => {
    // Sans terminal, une demande de mot de passe bloquerait la requête sans rien afficher.
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    return (await run('git', args, { cwd: root, env, timeout: 60_000 })).stdout.trim();
  };
  const succeeds = (...args) => git(...args).then(() => true, () => false);

  /** Dossier à publier et branche courante, ou une explication si c'est impossible. */
  async function locate(appId) {
    const folder = path.relative(root, path.join(dataFolder, appId));
    if (folder.startsWith('..') || path.isAbsolute(folder)) throw new Problem(409, 'Publication impossible', 'Le dossier des données est hors du dépôt.');
    const branch = await git('rev-parse', '--abbrev-ref', 'HEAD').catch(() => undefined);
    if (!branch || branch === 'HEAD') throw new Problem(409, 'Publication impossible', 'Aucune branche Git n’est active.');
    if (await succeeds('check-ignore', '-q', folder)) throw new Problem(409, 'Publication impossible', 'Git ignore les données de cette application.');
    return { folder, branch };
  }

  return {
    /** @returns {Promise<{branch: string, pending: boolean}>} pending : des données ne sont pas encore sur GitHub */
    async status(appId) {
      const { folder, branch } = await locate(appId);
      if (await git('status', '--porcelain', '--', folder)) return { branch, pending: true };
      const unsent = await git('rev-list', '--count', '@{upstream}..HEAD', '--', folder).catch(() => undefined);
      return { branch, pending: unsent !== '0' };
    },

    async publish(appId) {
      const { folder, branch } = await locate(appId);
      try {
        await git('add', '--', folder);
        const unchanged = await succeeds('diff', '--cached', '--quiet', '--', folder);
        // « -- folder » laisse de côté tout autre fichier déjà préparé pour un commit.
        if (!unchanged) await git('commit', '-m', `data(${appId}): enregistre les modifications`, '--', folder);
        await git('push', '-u', 'origin', 'HEAD');
      } catch (error) {
        const hint = 'Vos textes restent enregistrés sur cette machine. Si GitHub a une version plus récente, lancez « git pull » puis recommencez.';
        throw new Problem(502, 'L’envoi sur GitHub a échoué', `${hint} Message de Git : ${(error.stderr || error.message).trim()}`);
      }
      return { branch, pending: false };
    },
  };
}
