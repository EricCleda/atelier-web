/**
 * Échange du JSON avec un serveur.
 * @param {string|URL} url
 * @param {{method?: string, body?: any}} [options]
 * @returns {Promise<any>} undefined si la réponse n'a pas de contenu
 * @throws {Error} si le serveur est injoignable, répond par une erreur ou si le JSON est invalide
 */
export async function requestJson(url, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { Accept: 'application/json', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    throw new Error(`Serveur injoignable (${url})`, { cause });
  }
  if (!response.ok) throw new Error(await describeError(response, url));
  return response.status === 204 ? undefined : response.json();
}

/**
 * Lit une ressource JSON.
 * @param {string|URL} url
 * @returns {Promise<any>}
 */
export function getJson(url) {
  return requestJson(url);
}

async function describeError(response, url) {
  // Les API de l'atelier expliquent leurs erreurs au format Problem Details (RFC 9457).
  if (response.headers.get('Content-Type')?.startsWith('application/problem+json')) {
    const { title, detail } = await response.json();
    return detail ? `${title} : ${detail}` : title;
  }
  return `${response.status} ${response.statusText} (${url})`;
}
