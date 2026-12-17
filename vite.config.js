import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Polite, cached server-side proxy plugin for api.doggy.market so the browser
 * can inspect ANY real Doginal (#0..#10,999) live without CORS issues or rate-limit spikes.
 */
function doginalsApiProxy() {
  const cacheDir = path.resolve(process.cwd(), '.cache');
  const cacheFile = path.join(cacheDir, 'inscriptions-cache.json');
  let diskCache = {};
  try {
    if (fs.existsSync(cacheFile)) {
      diskCache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    }
  } catch {
    diskCache = {};
  }

  let saveTimer = null;
  function persistCache() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        fs.mkdirSync(cacheDir, { recursive: true });
        fs.writeFileSync(cacheFile, JSON.stringify(diskCache), 'utf8');
      } catch {
        // ignore disk errors
      }
    }, 800);
  }

  // Serial rate-limited queue (max ~2 req/sec to stay polite to api.doggy.market)
  const inflight = new Map();
  let lastFetchTs = 0;

  async function fetchInscriptionLive(num) {
    const key = String(num);
    if (diskCache[key]) return { ...diskCache[key], _source: 'cache' };
    if (inflight.has(key)) return inflight.get(key);

    const promise = (async () => {
      const wait = Math.max(0, 420 - (Date.now() - lastFetchTs));
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      lastFetchTs = Date.now();

      const res = await fetch(`https://api.doggy.market/inscriptions/${num}`, {
        headers: { 'User-Agent': 'Doginals11kChronicle/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        throw new Error(`Upstream HTTP ${res.status}`);
      }
      const d = await res.json();
      let textPreview = null;
      if (d.contentType && d.contentType.startsWith('text/') && (d.contentLength || 0) <= 512) {
        try {
          const tres = await fetch(`https://cdn.doggy.market/content/${d.inscriptionId}`, {
            signal: AbortSignal.timeout(5000),
          });
          if (tres.ok) textPreview = (await tres.text()).slice(0, 240);
        } catch {
          // ignore
        }
      }
      const record = {
        n: d.inscriptionNumber,
        id: d.inscriptionId,
        blk: d.blockHeight,
        ts: d.inscribedAt,
        ct: d.contentType || 'unknown',
        len: d.contentLength || 0,
        colId: d.nft?.collectionId || null,
        colName: d.nft?.collection?.name || null,
        itemName: d.nft?.itemName || null,
        itemId: d.nft?.itemId || null,
        minter: d.inscribedBy || null,
        owner: d.owner || null,
        held: Boolean(d.inscribedBy && d.owner && d.inscribedBy === d.owner),
        listedPriceDoge: d.listed?.price ? Math.round(d.listed.price / 1e8) : null,
        text: textPreview,
      };
      diskCache[key] = record;
      persistCache();
      return { ...record, _source: 'live' };
    })().finally(() => {
      inflight.delete(key);
    });

    inflight.set(key, promise);
    return promise;
  }

  return {
    name: 'doginals-api-proxy',
    configureServer(server) {
      server.middlewares.use('/api/inscription/', async (req, res) => {
        const raw = (req.url || '').replace(/^\//, '').split('?')[0];
        const num = Number.parseInt(raw, 10);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (!Number.isInteger(num) || num < 0 || num > 10999) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Inscription number must be 0..10999' }));
          return;
        }
        try {
          const data = await fetchInscriptionLive(num);
          res.statusCode = 200;
          res.end(JSON.stringify(data));
        } catch (err) {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: err.message || 'Upstream fetch failed' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), doginalsApiProxy()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
