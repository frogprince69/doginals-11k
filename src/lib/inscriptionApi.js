import anchorPayload from '../data/doginalsAnchors.json';

const clientCache = new Map();
for (const a of anchorPayload.anchors || []) {
  // Only store exact anchors as fully hydrated records; bonus specimens are also great
  clientCache.set(a.n, { ...a, _source: a.bonusSpecimen ? 'listed' : 'anchor' });
}

const inflight = new Map();

export function getCdnImageUrl(inscriptionId) {
  if (!inscriptionId) return null;
  return `https://cdn.doggy.market/content/${inscriptionId}`;
}

export function getCachedInscription(num) {
  return clientCache.get(num) || null;
}

/**
 * Fetches live on-chain metadata for ANY Doginal #0..#10,999 via our local Vite proxy
 * (/api/inscription/:num -> api.doggy.market/inscriptions/:num with disk cache).
 */
export async function fetchInscriptionByNumber(num) {
  const n = Math.max(0, Math.min(10999, Math.floor(Number(num) || 0)));
  const existing = clientCache.get(n);
  if (existing && !existing.bonusSpecimen) {
    return existing;
  }
  if (inflight.has(n)) return inflight.get(n);

  const p = fetch(`/api/inscription/${n}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      clientCache.set(n, data);
      return data;
    })
    .catch((err) => {
      // Fall back to bonus specimen if we had one
      if (existing) return existing;
      throw err;
    })
    .finally(() => {
      inflight.delete(n);
    });

  inflight.set(n, p);
  return p;
}

export function getAllAnchoredSpecimens() {
  return anchorPayload.anchors || [];
}

export function getAnchorPayload() {
  return anchorPayload;
}
