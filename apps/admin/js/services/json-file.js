/** Propose un fichier JSON au téléchargement. */
export function downloadJson(filename, data) {
  const url = URL.createObjectURL(new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  // Certains navigateurs lisent l'adresse juste après le clic : la libérer tout de suite annulerait le téléchargement.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** @param {File} file @returns {Promise<any>} */
export async function readJsonFile(file) {
  try {
    return JSON.parse(await file.text());
  } catch (cause) {
    throw new Error(`« ${file.name} » n’est pas un fichier JSON valide.`, { cause });
  }
}
