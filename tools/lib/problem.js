/** Erreur renvoyée au client au format Problem Details (RFC 9457). */
export class Problem extends Error {
  constructor(status, title, detail, headers = {}) {
    super(detail ?? title);
    Object.assign(this, { status, title, detail, headers });
  }
}
