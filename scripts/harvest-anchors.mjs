import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_PATH = path.resolve(process.cwd(), 'src/data/doginalsAnchors.json');

// 38 surgical, high-resolution anchors spanning ALL 4 acts of 0..10999
// (Polite serial fetch with 550ms spacing to stay comfortably below API rate limits)
const nums = [
  0, 1, 2, 3, 5, 10, 15, 25, 40,
  50, 100, 200, 350, 500, 650,
  700, 1000, 1400, 1800, 2200, 2600, 3000,
  3600, 4200, 4800, 5400, 6000, 6600, 7200,
  7800, 8400, 8800, 9200, 9600, 9999, 10000,
  10400, 10600, 10800, 10999,
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Doginals11kChronicle/1.0' },
      signal: AbortSignal.timeout(9000),
    });
    if (res.status === 429) {
      console.log(`429 on ${url}, backing off ${attempt * 4}s...`);
      await sleep(attempt * 4000);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }
  throw new Error('Exhausted retries');
}

const byNumber = new Map();

console.log(`Politely fetching ${nums.length} anchor Doginals across #0..#10,999...`);
for (const n of nums) {
  try {
    const d = await fetchJson(`https://api.doggy.market/inscriptions/${n}`);
    let textPreview = null;
    if (d.contentType && d.contentType.startsWith('text/') && (d.contentLength || 0) <= 256) {
      try {
        const tres = await fetch(`https://cdn.doggy.market/content/${d.inscriptionId}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (tres.ok) textPreview = (await tres.text()).slice(0, 160);
      } catch {
        // ignore
      }
    }
    byNumber.set(d.inscriptionNumber, {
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
    });
    process.stdout.write(`#${n}(${d.blockHeight}) `);
  } catch (err) {
    console.error(`\nSkipped #${n}: ${err.message}`);
  }
  await sleep(600);
}
console.log('\nFetching collection telemetry...');

const collectionSlugs = ['dogecoin-punks', 'dogesmokes', 'dopedoges', 'sub100k'];
const collectionStats = {};
for (const slug of collectionSlugs) {
  try {
    await sleep(600);
    const j = await fetchJson(`https://api.doggy.market/nfts/${slug}`);
    collectionStats[slug] = {
      volumeDoge: Math.round((j.volume || 0) / 1e8),
      trades: j.trades || 0,
      listed: j.listed || 0,
      floorDoge: j.recentlyListed?.[0]?.price ? Math.round(j.recentlyListed[0].price / 1e8) : null,
    };
    // Harvest bonus real sub-11k specimens from recentlyListed without extra API calls!
    if (Array.isArray(j.recentlyListed)) {
      for (const item of j.recentlyListed) {
        if (
          typeof item.inscriptionNumber === 'number' &&
          item.inscriptionNumber >= 0 &&
          item.inscriptionNumber <= 10999 &&
          !byNumber.has(item.inscriptionNumber) &&
          item.inscriptionId
        ) {
          byNumber.set(item.inscriptionNumber, {
            n: item.inscriptionNumber,
            id: item.inscriptionId,
            blk: null, // interpolated from neighboring real anchors
            ts: null,
            ct: item.contentType || 'image/png',
            len: item.contentLength || 1024,
            colId: slug,
            colName:
              slug === 'dogecoin-punks'
                ? 'Dogecoin Punks'
                : slug === 'dogesmokes'
                  ? 'Doge Smokes'
                  : slug === 'dopedoges'
                    ? 'Dope Doges'
                    : 'Sub 100k',
            itemName: item.itemName || null,
            itemId: item.itemId || null,
            minter: null,
            owner: null,
            held: false,
            listedPriceDoge: item.price ? Math.round(item.price / 1e8) : null,
            text: null,
            bonusSpecimen: true,
          });
        }
      }
    }
  } catch (e) {
    console.error(`Collection ${slug} failed:`, e.message);
  }
}

const anchors = Array.from(byNumber.values()).sort((a, b) => a.n - b.n);
const exactAnchors = anchors.filter((a) => a.blk !== null);

// Interpolate blockHeight/timestamp for any bonus specimens cleanly from exact real anchors
for (const a of anchors) {
  if (a.blk === null) {
    let prev = exactAnchors[0];
    let next = exactAnchors[exactAnchors.length - 1];
    for (let i = 0; i < exactAnchors.length - 1; i++) {
      if (exactAnchors[i].n <= a.n && exactAnchors[i + 1].n >= a.n) {
        prev = exactAnchors[i];
        next = exactAnchors[i + 1];
        break;
      }
    }
    const ratio = next.n === prev.n ? 0 : (a.n - prev.n) / (next.n - prev.n);
    a.blk = Math.round(prev.blk + ratio * (next.blk - prev.blk));
    const t0 = Date.parse(prev.ts);
    const t1 = Date.parse(next.ts);
    a.ts = new Date(Math.round(t0 + ratio * (t1 - t0))).toISOString();
  }
}

const heldExact = exactAnchors.filter((r) => r.held).length;
const payload = {
  harvestedAt: new Date().toISOString(),
  range: { start: 0, end: 10999, total: 11000 },
  genesis: {
    inscriptionNumber: 0,
    blockHeight: exactAnchors[0]?.blk ?? 4609723,
    timestamp: exactAnchors[0]?.ts ?? '2023-02-24T07:45:34.000Z',
  },
  horizon: {
    inscriptionNumber: 10999,
    blockHeight: exactAnchors[exactAnchors.length - 1]?.blk ?? 4610872,
    timestamp: exactAnchors[exactAnchors.length - 1]?.ts ?? '2023-02-25T04:09:07.000Z',
  },
  sampleStats: {
    exactAnchors: exactAnchors.length,
    totalSpecimens: anchors.length,
    stillHeldByMinter: heldExact,
    holdRatePct: Number(((heldExact / Math.max(1, exactAnchors.length)) * 100).toFixed(1)),
  },
  collectionStats,
  anchors,
};

await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
await fs.writeFile(OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
console.log(`Saved ${anchors.length} real Doginal records (${exactAnchors.length} exact anchors) to ${OUT_PATH}`);
