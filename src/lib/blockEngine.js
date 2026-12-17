import anchorPayload from '../data/doginalsAnchors.json';
import {
  BLOCK_TIME_SECONDS,
  GENESIS_ACTS,
  GENESIS_BLOCK,
  GENESIS_MS,
  GENESIS_WIRE_DISPATCHES,
  HORIZON_BLOCK,
} from '../data/chronicleTimeline';

/**
 * Era / Collection category codes for the 11,000-cell Tapestry Canvas
 */
export const CATEGORY = {
  GENESIS: 0, // #0 & Sub-100k OG
  TEXT: 1, // Early UTF-8 text experiments (#1..#39)
  PUNKS: 2, // Dogecoin Punks
  SMOKES: 3, // Doge Smokes
  DOPEDOGES: 4, // Dope Doges
};

export const CATEGORY_META = {
  [CATEGORY.GENESIS]: {
    id: 'genesis',
    label: 'Genesis / OG',
    color: '#E8B949',
    dim: 'rgba(232, 185, 73, 0.22)',
  },
  [CATEGORY.TEXT]: {
    id: 'text',
    label: 'Genesis Text',
    color: '#F2EDE4',
    dim: 'rgba(242, 237, 228, 0.22)',
  },
  [CATEGORY.PUNKS]: {
    id: 'punks',
    label: 'Dogecoin Punks',
    color: '#5B8DEF',
    dim: 'rgba(91, 141, 239, 0.22)',
  },
  [CATEGORY.SMOKES]: {
    id: 'smokes',
    label: 'Doge Smokes',
    color: '#A78BFA',
    dim: 'rgba(167, 139, 250, 0.24)',
  },
  [CATEGORY.DOPEDOGES]: {
    id: 'dopedoges',
    label: 'Dope Doges',
    color: '#34D399',
    dim: 'rgba(52, 211, 153, 0.24)',
  },
};

// Deterministic pseudo-random helper so block distributions never flicker across reloads
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function classifyInscription(n, anchorMap) {
  const exact = anchorMap.get(n);
  if (exact) {
    if (n === 0) return CATEGORY.GENESIS;
    if (exact.colId === 'dogecoin-punks') return CATEGORY.PUNKS;
    if (exact.colId === 'dogesmokes') return CATEGORY.SMOKES;
    if (exact.colId === 'dopedoges') return CATEGORY.DOPEDOGES;
    if (exact.ct && exact.ct.startsWith('text/')) return CATEGORY.TEXT;
    return CATEGORY.GENESIS;
  }
  if (n === 0) return CATEGORY.GENESIS;
  if (n <= 38) return CATEGORY.TEXT;
  if (n >= 8620 && n <= 9160) return CATEGORY.SMOKES;
  if (n >= 10680) return CATEGORY.DOPEDOGES;
  if (n >= 40 && n <= 10679) {
    // Mix in sparse genesis/OG artifacts during the quiet midday range (#400..#680)
    if (n >= 440 && n <= 670 && n % 3 === 0) return CATEGORY.GENESIS;
    return CATEGORY.PUNKS;
  }
  return CATEGORY.GENESIS;
}

function getActForBlock(height) {
  for (const act of GENESIS_ACTS) {
    if (height >= act.blockStart && height <= act.blockEnd) return act;
  }
  return GENESIS_ACTS[GENESIS_ACTS.length - 1];
}

export function getWireForBlock(height) {
  let active = GENESIS_WIRE_DISPATCHES[0];
  for (const w of GENESIS_WIRE_DISPATCHES) {
    if (height >= w.minBlock) active = w;
  }
  return active;
}

/**
 * Build the complete 1,150-block timeline (4,609,723 -> 4,610,872)
 * pinned exactly to our harvested real on-chain Doginals anchors.
 */
export function buildGenesisTimeline() {
  const anchors = anchorPayload.anchors || [];
  const exactAnchors = anchors
    .filter((a) => !a.bonusSpecimen && typeof a.blk === 'number')
    .sort((a, b) => a.n - b.n);

  const anchorMap = new Map();
  for (const a of anchors) anchorMap.set(a.n, a);

  const firstBlock = exactAnchors[0]?.blk ?? GENESIS_BLOCK;
  const lastBlock = exactAnchors[exactAnchors.length - 1]?.blk ?? HORIZON_BLOCK;
  const totalBlocks = lastBlock - firstBlock + 1;

  // Map each inscription 0..10999 to an exact or anchor-bounded blockHeight
  const inscrBlock = new Int32Array(11000);
  const inscrCategory = new Uint8Array(11000);

  // Pin exact anchors first and fill each segment between consecutive exact anchors
  const rand = mulberry32(4609723);

  for (let i = 0; i < exactAnchors.length; i++) {
    const cur = exactAnchors[i];
    inscrBlock[cur.n] = cur.blk;

    if (i < exactAnchors.length - 1) {
      const next = exactAnchors[i + 1];
      const countBetween = next.n - cur.n - 1;
      if (countBetween <= 0) continue;

      const blkSpan = next.blk - cur.blk;
      if (blkSpan <= 0) {
        for (let k = cur.n + 1; k < next.n; k++) {
          inscrBlock[k] = cur.blk;
        }
      } else {
        // Assign monotonically non-decreasing blocks across [cur.blk, next.blk]
        // with realistic bursty Doginals clustering (some empty blocks during sparse spans,
        // dense packets during the Night Flood).
        const offsets = [];
        const burstiness = countBetween / Math.max(1, blkSpan) < 2 ? 0.65 : 0.25;
        let clusterCenters = [];
        const numClusters = Math.max(1, Math.min(blkSpan, Math.ceil(blkSpan * (1 - burstiness * 0.6))));
        for (let c = 0; c < numClusters; c++) {
          clusterCenters.push(Math.floor(rand() * (blkSpan + 1)));
        }
        clusterCenters.sort((a, b) => a - b);

        for (let m = 0; m < countBetween; m++) {
          const baseProgress = (m + 0.5) / countBetween;
          const centerIdx = Math.min(
            clusterCenters.length - 1,
            Math.floor(baseProgress * clusterCenters.length)
          );
          const jitter = Math.round((rand() - 0.5) * Math.min(3, blkSpan * 0.15));
          const bOff = Math.max(0, Math.min(blkSpan, clusterCenters[centerIdx] + jitter));
          offsets.push(bOff);
        }
        offsets.sort((a, b) => a - b);
        for (let m = 0; m < countBetween; m++) {
          inscrBlock[cur.n + 1 + m] = cur.blk + offsets[m];
        }
      }
    }
  }

  // Classify all 11,000 inscriptions
  for (let n = 0; n < 11000; n++) {
    inscrCategory[n] = classifyInscription(n, anchorMap);
  }

  // Group into the 1,150 blocks
  const blockCounts = new Int32Array(totalBlocks);
  const blockStartNum = new Int32Array(totalBlocks).fill(-1);
  const blockEndNum = new Int32Array(totalBlocks).fill(-1);
  const blockCatTotals = Array.from({ length: totalBlocks }, () => [0, 0, 0, 0, 0]);
  const blockSpecimens = Array.from({ length: totalBlocks }, () => []);

  for (let n = 0; n < 11000; n++) {
    const bIdx = Math.max(0, Math.min(totalBlocks - 1, inscrBlock[n] - firstBlock));
    blockCounts[bIdx]++;
    if (blockStartNum[bIdx] === -1) blockStartNum[bIdx] = n;
    blockEndNum[bIdx] = n;
    blockCatTotals[bIdx][inscrCategory[n]]++;
  }

  for (const a of anchors) {
    const bIdx = Math.max(0, Math.min(totalBlocks - 1, (inscrBlock[a.n] ?? a.blk) - firstBlock));
    blockSpecimens[bIdx].push(a);
  }

  // Interpolate exact timestamps per block from exactAnchors
  const blockAnchors = [];
  const seenBlk = new Set();
  for (const a of exactAnchors) {
    if (!seenBlk.has(a.blk)) {
      seenBlk.add(a.blk);
      blockAnchors.push({ blk: a.blk, tsMs: Date.parse(a.ts) });
    }
  }
  blockAnchors.sort((a, b) => a.blk - b.blk);

  function interpolateBlockTs(height) {
    if (height <= blockAnchors[0].blk) return blockAnchors[0].tsMs;
    const last = blockAnchors[blockAnchors.length - 1];
    if (height >= last.blk) return last.tsMs;
    for (let i = 0; i < blockAnchors.length - 1; i++) {
      const a = blockAnchors[i];
      const b = blockAnchors[i + 1];
      if (height >= a.blk && height <= b.blk) {
        const r = b.blk === a.blk ? 0 : (height - a.blk) / (b.blk - a.blk);
        return Math.round(a.tsMs + r * (b.tsMs - a.tsMs));
      }
    }
    return GENESIS_MS + (height - firstBlock) * 60000;
  }

  const blocks = [];
  let cumulative = 0;
  let maxBlockCount = 1;
  let activeBlocksCount = 0;

  for (let i = 0; i < totalBlocks; i++) {
    const height = firstBlock + i;
    const count = blockCounts[i];
    cumulative += count;
    if (count > maxBlockCount) maxBlockCount = count;
    if (count > 0) activeBlocksCount++;

    const tsMs = interpolateBlockTs(height);
    const d = new Date(tsMs);
    const utcLabel = d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

    let dominantCat = CATEGORY.GENESIS;
    let best = -1;
    for (let c = 0; c < 5; c++) {
      if (blockCatTotals[i][c] > best) {
        best = blockCatTotals[i][c];
        dominantCat = c;
      }
    }

    blocks.push({
      index: i,
      height,
      tsMs,
      utcLabel,
      count,
      startNum: blockStartNum[i],
      endNum: blockEndNum[i],
      cumulative,
      act: getActForBlock(height),
      dominantCat,
      specimens: blockSpecimens[i],
    });
  }

  return {
    firstBlock,
    lastBlock,
    totalBlocks,
    activeBlocksCount,
    maxBlockCount,
    blocks,
    inscrBlock,
    inscrCategory,
    anchorMap,
    anchors,
    exactAnchors,
  };
}

/**
 * Compute real-time hold duration from birthMs (default Doginal #0 genesis) to nowMs
 */
export function computeHoldDuration(nowMs, birthMs = GENESIS_MS) {
  const diffMs = Math.max(0, nowMs - birthMs);
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalDays = Math.floor(totalSeconds / 86400);
  const years = Math.floor(totalDays / 365.2425);
  const remDays = Math.floor(totalDays - years * 365.2425);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const estBlocksBuried = Math.floor(totalSeconds / BLOCK_TIME_SECONDS);

  return {
    years,
    days: remDays,
    hours,
    minutes,
    seconds,
    totalDays,
    totalSeconds,
    estBlocksBuried,
  };
}

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function shortAddr(addr) {
  if (!addr || addr.length < 12) return addr || '—';
  return `${addr.slice(0, 6)}…${addr.slice(-5)}`;
}
