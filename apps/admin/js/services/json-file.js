import { downloadText } from '../../../../shared/services/download/download.js';

/** Propose un fichier JSON au téléchargement. */
export function downloadJson(filename, data) {
  downloadText(filename, `${JSON.stringify(data, null, 2)}\n`, 'application/json');
}

/** @param {File} file @returns {Promise<any>} */
export async function readJsonFile(file) {
  try {
    return JSON.parse(await file.text());
  } catch (cause) {
    throw new Error(`« ${file.name} » n’est pas un fichier JSON valide.`, { cause });
  }
}
