/**
 * Lit une ressource JSON.
 * @param {string|URL} url
 * @returns {Promise<any>}
 * @throws {Error} si le serveur répond par une erreur ou si le JSON est invalide
 */
export async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} (${url})`);
  return response.json();
}
