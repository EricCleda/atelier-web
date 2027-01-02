/**
 * Propose un texte au téléchargement.
 * @param {string} filename
 * @param {string} text
 * @param {string} type Type MIME, par exemple « application/json »
 */
export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  // Certains navigateurs lisent l'adresse juste après le clic : la libérer tout de suite annulerait le téléchargement.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
