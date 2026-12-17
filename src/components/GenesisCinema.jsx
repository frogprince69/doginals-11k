import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Search,
  ChevronDown,
  Zap,
  ShieldCheck,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { CATEGORY_META, getWireForBlock, pad2 } from '../lib/blockEngine';
import { getCdnImageUrl } from '../lib/inscriptionApi';
import { blockAudio } from '../lib/audioEngine';

const SPEEDS = [
  { id: '1x', label: '1 blk/s', ms: 1000, step: 1, autoSkip: false },
  { id: 'flow', label: 'Flow', ms: 850, step: 1, autoSkip: true },
  { id: '5x', label: '5×', ms: 200, step: 1, autoSkip: false },
  { id: '20x', label: '20×', ms: 75, step: 2, autoSkip: false },
];

const MILESTONES = [
  { id: 'm0', label: '#0 First Doginal', short: '#0', block: 4609723, num: 0 },
  { id: 'm33', label: '#33 First Dogepunk', short: '#33 Punk', block: 4609814, num: 33 },
  { id: 'm700', label: 'Night Flood Begins', short: 'Night Flood', block: 4610482, num: 700 },
  { id: 'm10k', label: '#10,000 Sealed', short: '#10K', block: 4610680, num: 10000 },
  { id: 'm10694', label: '#10,694 Last Dogepunk', short: '#10,694', block: 4610699, num: 10694 },
  { id: 'm10999', label: '#10,999 Horizon', short: '#11K', block: 4610872, num: 10999 },
];

const PALETTE = ['#F5B942', '#F5F2EB', '#528BFF', '#B084FF', '#2EE59D'];

function formatCinemaClock(tsMs) {
  const d = new Date(tsMs);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
}

function cleanText(t, len) {
  if (!t) return 'TXT';
  if (t.includes('\uFFFD')) return `[${len || 1}B]`;
  return t;
}

export default function GenesisCinema({
  timeline,
  hold,
  audioEnabled,
  onToggleAudio,
  onInspectInscription,
  onScrollToThread,
  onOpenVault,
}) {
  const canvasRef = useRef(null);
  const scrubberRef = useRef(null);
  const draggingRef = useRef(false);

  const [blockIndex, setBlockIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedId, setSpeedId] = useState('flow');
  const [milestoneBanner, setMilestoneBanner] = useState(null);
  const [hoveredSprite, setHoveredSprite] = useState(null);

  // Refs shared with the 60fps animation loop so it NEVER stalls or re-mounts
  const stateRef = useRef({
    blockIndex: 0,
    sprites: [], // flying 3D pixel-art & text entities
    gates: [], // 3D perspective wireframe block gates rushing toward camera
    shockwaves: [], // luminous ring pulses on active blocks
    stars: [], // ambient deep-space dust
    heroSpec: null, // focused center-stage specimen when quiet/milestone
    hitBoxes: [], // screen-space clickable rects of currently visible flying artworks
    imageBank: new Map(), // id -> HTMLImageElement
    lastBlockIdx: -1,
    time: 0,
    mouseX: 0,
    mouseY: 0,
  });

  const speed = useMemo(
    () => SPEEDS.find((s) => s.id === speedId) || SPEEDS[1],
    [speedId]
  );
  const currentBlock = timeline.blocks[blockIndex] || timeline.blocks[0];
  const wire = useMemo(() => getWireForBlock(currentBlock.height), [currentBlock.height]);

  // Preload all 68 real Doginal PNG sprites directly into GPU-ready HTMLImageElements
  useEffect(() => {
    const bank = stateRef.current.imageBank;
    for (const a of timeline.anchors) {
      if (!a.id || (a.ct && a.ct.startsWith('text/'))) continue;
      if (bank.has(a.id)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = getCdnImageUrl(a.id);
      bank.set(a.id, img);
    }

    // Seed subtle ambient depth dust
    if (stateRef.current.stars.length === 0) {
      for (let i = 0; i < 90; i++) {
        stateRef.current.stars.push({
          x: (Math.random() - 0.5) * 2.4,
          y: (Math.random() - 0.5) * 1.8,
          z: Math.random(),
          size: 0.7 + Math.random() * 1.3,
        });
      }
    }

    // Initialize hero specimen on #0
    const g0 = timeline.anchorMap.get(0);
    if (g0) stateRef.current.heroSpec = g0;
  }, [timeline]);

  // Block playback clock (quasi-realtime 1 block/sec or Flow / 5x / 20x)
  useEffect(() => {
    if (!isPlaying) return undefined;
    const isQuiet = currentBlock.count === 0;
    const delay = speed.autoSkip && isQuiet ? 38 : speed.ms;

    const timer = setTimeout(() => {
      setBlockIndex((prev) => {
        if (prev >= timeline.totalBlocks - 1) {
          setIsPlaying(false);
          return prev;
        }
        if (speed.autoSkip && timeline.blocks[prev].count === 0) {
          let next = prev;
          for (let k = 0; k < 4 && next < timeline.totalBlocks - 1; k++) {
            next++;
            if (timeline.blocks[next].count > 0) break;
          }
          return next;
        }
        return Math.min(timeline.totalBlocks - 1, prev + speed.step);
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [isPlaying, blockIndex, speed, currentBlock.count, timeline]);

  // Spawn 3D gates, flying pixel art, text monoliths, and shockwaves whenever block advances!
  useEffect(() => {
    const b = timeline.blocks[blockIndex];
    if (!b) return;
    const st = stateRef.current;
    st.blockIndex = blockIndex;

    if (st.lastBlockIdx === blockIndex) return;
    st.lastBlockIdx = blockIndex;

    blockAudio.playBlock(b.count, b.height);

    // Check iconic milestone banner triggers
    const hitMilestone = MILESTONES.find((m) => m.block === b.height);
    if (hitMilestone) {
      setMilestoneBanner({ ...hitMilestone, key: `${hitMilestone.id}-${Date.now()}` });
    }

    const catColor = PALETTE[b.dominantCat] || '#F5B942';

    // Always spawn a physical 3D perspective block gate! (Quiet blocks = subtle silver gate; Active = glowing gold/colored gate!)
    st.gates.push({
      z: 1.0,
      height: b.height,
      count: b.count,
      color: b.count > 0 ? catColor : '#3A4256',
      active: b.count > 0,
    });
    if (st.gates.length > 26) st.gates.shift();

    if (b.count === 0) return;

    // Shockwave ring on active block
    st.shockwaves.push({
      r: 0.04,
      maxR: 0.42 + Math.min(0.45, Math.log10(b.count + 1) * 0.2),
      alpha: Math.min(0.85, 0.35 + Math.log10(b.count + 1) * 0.22),
      color: catColor,
    });

    // Determine which real Doginal specimens to launch into 3D space!
    let pool = [];
    if (b.specimens && b.specimens.length > 0) {
      pool = [...b.specimens];
    }

    // Pad dramatic flood blocks with nearby real verified specimens from the same collection era!
    const desiredCount =
      b.height === 4609723
        ? 1
        : b.count === 1
          ? 1
          : Math.min(18, Math.max(2, Math.ceil(Math.sqrt(b.count) * 1.45)));

    const sameEraAnchors = timeline.anchors.filter((a) => {
      if (b.dominantCat === 1) return a.ct && a.ct.startsWith('text/');
      if (b.dominantCat === 3) return a.colId === 'dogesmokes';
      if (b.dominantCat === 4) return a.colId === 'dopedoges';
      if (b.dominantCat === 2) return a.colId === 'dogecoin-punks';
      return true;
    });
    const fallbackPool = sameEraAnchors.length > 0 ? sameEraAnchors : timeline.anchors;

    while (pool.length < desiredCount) {
      const pick = fallbackPool[(b.height * 7 + pool.length * 13) % fallbackPool.length];
      pool.push(pick);
    }

    // Pin the lead specimen to center hero spotlight
    st.heroSpec = pool[0];

    // Launch real artworks flying outward in 3D space!
    const total = pool.length;
    pool.forEach((spec, idx) => {
      const isText = spec.ct && spec.ct.startsWith('text/');
      // Distribute nicely around the focal ring so center stays readable while flooding the viewport
      const angle =
        total === 1
          ? (Math.random() - 0.5) * 0.4
          : (idx / total) * Math.PI * 2 + (b.height % 17) * 0.37;
      const radius = total === 1 ? 0.36 : 0.36 + (idx % 4) * 0.16 + Math.random() * 0.14;
      const targetX = Math.cos(angle) * radius * 1.35;
      const targetY = Math.sin(angle) * radius * 0.85;

      // Assign actual sequential inscription number inside this block for authentic labeling
      const seqNum =
        b.specimens && idx < b.specimens.length
          ? spec.n
          : b.startNum !== -1
            ? Math.min(b.endNum, b.startNum + Math.floor((idx / Math.max(1, total)) * b.count))
            : spec.n;

      st.sprites.push({
        spec,
        displayNum: seqNum,
        isText,
        textLabel: isText ? cleanText(spec.text, spec.len) : null,
        x: targetX,
        y: targetY,
        z: 0.96 - idx * 0.025, // slight staggered wave depth
        vz: 0.22 + Math.random() * 0.14 + (b.count > 40 ? 0.12 : 0),
        rot: (Math.random() - 0.5) * 0.08,
        accent: catColor,
        born: performance.now(),
      });
    });

    if (st.sprites.length > 110) {
      st.sprites = st.sprites.slice(st.sprites.length - 110);
    }
  }, [blockIndex, timeline]);

  // 60FPS FULL-BLEED SPACE-TIME CANVAS LOOP
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let rafId = 0;
    let lastNow = performance.now();

    function frame(now) {
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      const st = stateRef.current;
      st.time += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(420, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = w * 0.5 + st.mouseX * 14;
      const cy = h * 0.48 + st.mouseY * 10;
      const curBlk = timeline.blocks[st.blockIndex] || timeline.blocks[0];
      const activeColor = PALETTE[curBlk.dominantCat] || '#F5B942';

      // Deep cinema obsidian backdrop with dynamic atmospheric aura
      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, w, h);

      const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.58);
      aura.addColorStop(0, curBlk.count > 0 ? `${activeColor}20` : 'rgba(245, 185, 66, 0.055)');
      aura.addColorStop(0.45, 'rgba(10, 13, 22, 0.25)');
      aura.addColorStop(1, 'rgba(5, 6, 8, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);

      // 1. Subtle deep space dust drifting outward
      for (const s of st.stars) {
        s.z -= dt * (curBlk.count > 20 ? 0.32 : 0.08);
        if (s.z <= 0.02) {
          s.z = 1.0;
          s.x = (Math.random() - 0.5) * 2.4;
          s.y = (Math.random() - 0.5) * 1.8;
        }
        const inv = 0.22 / s.z;
        const sx = cx + s.x * w * 0.45 * inv;
        const sy = cy + s.y * h * 0.45 * inv;
        if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
        ctx.fillStyle = `rgba(245, 242, 235, ${Math.min(0.45, (1 - s.z) * 0.5)})`;
        ctx.fillRect(sx, sy, s.size, s.size);
      }

      // 2. Giant Ghosted Architectural Block Numeral behind everything
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.min(w * 0.145, 210)}px Syne, sans-serif`;
      ctx.fillStyle = curBlk.count > 0 ? 'rgba(245, 242, 235, 0.038)' : 'rgba(245, 242, 235, 0.022)';
      ctx.fillText(curBlk.height.toLocaleString(), cx, cy);
      ctx.restore();

      // 3. Perspective 3D Wireframe Block Gates rushing past the viewer
      const gateSpeed = curBlk.count > 25 ? 0.55 : 0.32;
      for (let i = st.gates.length - 1; i >= 0; i--) {
        const g = st.gates[i];
        g.z -= dt * gateSpeed;
        if (g.z <= 0.03) {
          st.gates.splice(i, 1);
          continue;
        }
        const scale = 0.24 / g.z;
        const gw = w * 0.52 * scale;
        const gh = h * 0.52 * scale;
        const alpha = Math.min(0.55, (1 - g.z) * (g.active ? 0.65 : 0.22)) * Math.min(1, g.z * 6);
        ctx.save();
        ctx.strokeStyle = g.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = g.active ? 1.4 : 0.7;
        ctx.strokeRect(cx - gw / 2, cy - gh / 2, gw, gh);
        if (g.active && g.z < 0.75 && g.z > 0.18) {
          ctx.font = '500 10px "IBM Plex Mono", monospace';
          ctx.fillStyle = g.color;
          ctx.fillText(`#${g.height.toLocaleString()}  +${g.count}`, cx - gw / 2 + 8, cy - gh / 2 - 6);
        }
        ctx.restore();
      }

      // 4. Radial Shockwaves on Active Blocks
      for (let i = st.shockwaves.length - 1; i >= 0; i--) {
        const sw = st.shockwaves[i];
        sw.r += dt * 0.65;
        sw.alpha -= dt * 0.75;
        if (sw.alpha <= 0 || sw.r >= sw.maxR) {
          st.shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1, sw.r * Math.min(w, h)), 0, Math.PI * 2);
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Center Focal Monument (Hero Artwork breathing crisply in center)
      const hero = st.heroSpec;
      const newHitBoxes = [];
      if (hero) {
        const heroSize = Math.min(w * 0.24, h * 0.34, 240);
        const bob = Math.sin(st.time * 1.8) * 5;
        const hx = cx - heroSize / 2;
        const hy = cy - heroSize / 2 + bob;

        // Soft glowing backdrop halo behind floating pixel art (ZERO box!)
        const hGlow = ctx.createRadialGradient(cx, cy + bob, heroSize * 0.1, cx, cy + bob, heroSize * 0.85);
        hGlow.addColorStop(0, `${activeColor}28`);
        hGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hGlow;
        ctx.fillRect(cx - heroSize, cy - heroSize + bob, heroSize * 2, heroSize * 2);

        if (hero.ct && hero.ct.startsWith('text/')) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `800 ${Math.min(72, heroSize * 0.32)}px Syne, sans-serif`;
          ctx.fillStyle = '#F5F2EB';
          ctx.fillText(`“${cleanText(hero.text, hero.len)}”`, cx, cy + bob);
          ctx.restore();
        } else {
          const img = st.imageBank.get(hero.id);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.shadowColor = 'rgba(0,0,0,0.65)';
            ctx.shadowBlur = 28;
            ctx.drawImage(img, hx, hy, heroSize, heroSize);
            ctx.restore();
          }
        }

        // Crisp floating caption directly beneath hero artifact
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#F5B942';
        const colLabel =
          hero.n === 0
            ? 'FIRST DOGINAL'
            : hero.n === 33
              ? 'FIRST DOGEPUNK'
              : hero.n === 10694
                ? 'LAST DOGEPUNK'
                : hero.colName || (hero.ct?.startsWith('text/') ? 'EARLY WORDS' : 'ORIGINAL');
        ctx.fillText(`#${hero.n.toLocaleString()}  ·  ${colLabel.toUpperCase()}`, cx, hy + heroSize + 20);
        ctx.restore();

        newHitBoxes.push({ x: hx, y: hy, w: heroSize, h: heroSize, num: hero.n, label: `#${hero.n} · ${colLabel}` });
      }

      // 6. Flying 3D Pixel-Art & Text Cascade (sorted far -> near)
      st.sprites.sort((a, b) => b.z - a.z);
      for (let i = st.sprites.length - 1; i >= 0; i--) {
        const sp = st.sprites[i];
        sp.z -= dt * sp.vz;
        if (sp.z <= 0.04) {
          st.sprites.splice(i, 1);
          continue;
        }
        // Perspective projection from center vanishing point
        const persp = 0.28 / sp.z;
        const sx = cx + sp.x * w * 0.55 * persp;
        const sy = cy + sp.y * h * 0.55 * persp;
        const size = Math.min(160, Math.max(16, 48 * persp));

        if (sx + size < -60 || sx - size > w + 60 || sy + size < -60 || sy - size > h + 60) {
          continue;
        }

        const fadeIn = Math.min(1, (1 - sp.z) * 5.5);
        const fadeOut = Math.min(1, (sp.z - 0.04) * 5.5);
        const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(sx, sy);
        ctx.rotate(sp.rot);

        if (sp.isText) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `700 ${Math.max(12, size * 0.34)}px Syne, sans-serif`;
          ctx.fillStyle = '#F5F2EB';
          ctx.fillText(sp.textLabel, 0, 0);
          ctx.font = '500 9px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#F5B942';
          ctx.fillText(`#${sp.displayNum}`, 0, size * 0.28);
        } else {
          const img = st.imageBank.get(sp.spec.id);
          if (img && img.complete && img.naturalWidth > 0) {
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, -size / 2, -size / 2, size, size);
            // Tiny crisp hairline glow frame only on larger close-up sprites
            if (size > 46) {
              ctx.strokeStyle = 'rgba(245, 242, 235, 0.2)';
              ctx.lineWidth = 1;
              ctx.strokeRect(-size / 2, -size / 2, size, size);
              ctx.font = '500 9px "IBM Plex Mono", monospace';
              ctx.fillStyle = 'rgba(245, 242, 235, 0.75)';
              ctx.fillText(`#${sp.displayNum.toLocaleString()}`, -size / 2, size / 2 + 11);
            }
          }
        }
        ctx.restore();

        if (alpha > 0.35 && size >= 28) {
          newHitBoxes.push({
            x: sx - size / 2,
            y: sy - size / 2,
            w: size,
            h: size,
            num: sp.spec.n,
            label: `#${sp.spec.n.toLocaleString()}`,
          });
        }
      }

      // 7. Embedded Frameless 11,000-Shard Mini-Monolith (Bottom-Right Corner of Cinema!)
      const monW = Math.min(220, w * 0.22);
      const monH = Math.round(monW * 0.45);
      const monX = w - monW - 24;
      const monY = h - monH - 96;
      if (w >= 760) {
        const cols = 110;
        const rows = 50; // 2 inscriptions per luminous shard = crisp ultra-dense monolith
        const cw = monW / cols;
        const ch = monH / rows;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 15, 0.65)';
        ctx.fillRect(monX - 6, monY - 18, monW + 12, monH + 24);

        ctx.font = '500 9px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#8C94A8';
        ctx.fillText('11,000 MONOLITH', monX, monY - 6);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F5B942';
        ctx.fillText(`${Math.round((curBlk.cumulative / 11000) * 100)}%`, monX + monW, monY - 6);
        ctx.textAlign = 'left';

        const mined = curBlk.cumulative;
        for (let idx = 0; idx < cols * rows; idx++) {
          const n = idx * 2;
          const col = idx % cols;
          const row = (idx / cols) | 0;
          const x = monX + col * cw;
          const y = monY + row * ch;
          if (n >= mined) {
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
          } else if (curBlk.startNum !== -1 && n >= curBlk.startNum - 1 && n <= curBlk.endNum) {
            ctx.fillStyle = '#FFF9E2';
          } else {
            ctx.fillStyle = PALETTE[timeline.inscrCategory[n]] || '#528BFF';
          }
          ctx.fillRect(x, y, Math.max(1, cw - 0.35), Math.max(1, ch - 0.35));
        }
        ctx.restore();
      }

      st.hitBoxes = newHitBoxes;
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [timeline]);

  // Draw the ultra-slim luminous seismic scrubber bar inside the floating cinema dock
  useEffect(() => {
    const canvas = scrubberRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(28, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { blocks, totalBlocks, maxBlockCount } = timeline;
    const barW = w / totalBlocks;
    const logMax = Math.log10(maxBlockCount + 1);

    // Center hairline rail
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, h - 2, w, 1);

    for (let i = 0; i < totalBlocks; i++) {
      const b = blocks[i];
      const x = i * barW;
      const played = i <= blockIndex;
      if (b.count === 0) {
        ctx.fillStyle = played ? 'rgba(245, 242, 235, 0.22)' : 'rgba(245, 242, 235, 0.07)';
        ctx.fillRect(x, h - 3, Math.max(1, barW), 1.5);
      } else {
        const norm = Math.log10(b.count + 1) / logMax;
        const barH = Math.max(4, norm * (h - 6));
        ctx.fillStyle = PALETTE[b.dominantCat] || '#F5B942';
        ctx.globalAlpha = played ? 0.95 : 0.24;
        ctx.fillRect(x, h - 2 - barH, Math.max(1.2, barW), barH);
        ctx.globalAlpha = 1;
      }
    }

    // Glowing playhead needle
    const px = ((blockIndex + 0.5) / totalBlocks) * w;
    ctx.fillStyle = '#F5B942';
    ctx.fillRect(px - 1, 0, 2, h);
    ctx.beginPath();
    ctx.arc(px, 3, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF8DE';
    ctx.fill();
  }, [timeline, blockIndex]);

  function seekFromPointer(e) {
    const canvas = scrubberRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setBlockIndex(Math.min(timeline.totalBlocks - 1, Math.floor(ratio * timeline.totalBlocks)));
  }

  function handleCanvasMove(e) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    stateRef.current.mouseX = (x / rect.width - 0.5) * 2;
    stateRef.current.mouseY = (y / rect.height - 0.5) * 2;

    // Check top-most hitBox under cursor
    const hits = stateRef.current.hitBoxes;
    let found = null;
    for (let i = hits.length - 1; i >= 0; i--) {
      const b = hits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        found = b;
        break;
      }
    }
    setHoveredSprite(found);
  }

  function handleCanvasClick() {
    if (hoveredSprite) {
      onInspectInscription(hoveredSprite.num);
    }
  }

  function jumpToBlock(height) {
    const idx = Math.max(0, Math.min(timeline.totalBlocks - 1, height - timeline.firstBlock));
    setBlockIndex(idx);
  }

  return (
    <section
      id="stream"
      className="relative h-screen min-h-[660px] w-full overflow-hidden bg-[#050608]"
    >
      {/* FULL-BLEED 60FPS 3D SPACE-TIME CANVAS */}
      <canvas
        ref={canvasRef}
        onMouseMove={handleCanvasMove}
        onMouseLeave={() => setHoveredSprite(null)}
        onClick={handleCanvasClick}
        className={`block h-full w-full ${hoveredSprite ? 'cursor-pointer' : 'cursor-default'}`}
      />

      {/* TOP-LEFT FLOATING ARCHITECTURAL TELEMETRY (ZERO BOXES) */}
      <div className="pointer-events-none absolute top-5 left-5 z-20 sm:top-7 sm:left-8">
        <div className="flex items-center gap-2.5">
          <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.22em] text-[#F5B942]">
            GENESIS 11,000
          </span>
          <span className="h-px w-6 bg-[#F5B942]/50" />
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#8C94A8]">
            {currentBlock.act.title}
          </span>
        </div>

        <div className="mt-1 flex items-baseline gap-3">
          <span className="font-display text-3xl font-extrabold tracking-tight text-[#F5F2EB] sm:text-5xl">
            {currentBlock.height.toLocaleString()}
          </span>
          <span
            className={`font-mono-tabular text-xs font-semibold ${
              currentBlock.count > 0 ? 'text-[#F5B942]' : 'text-[#636B7E]'
            }`}
          >
            {currentBlock.count > 0 ? `+${currentBlock.count} artworks` : 'empty block'}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tabular text-[11px] text-[#8C94A8]">
          <span>{formatCinemaClock(currentBlock.tsMs)} UTC</span>
          <span>·</span>
          <span className="text-[#F5F2EB]">
            {currentBlock.cumulative.toLocaleString()} / 11,000
          </span>
        </div>
      </div>

      {/* TOP-RIGHT FLOATING 3-YEAR HOLD CLOCK + SIMULTANEOUS WORLD WHISPER */}
      <div className="absolute top-5 right-5 z-20 flex flex-col items-end text-right sm:top-7 sm:right-8">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1 backdrop-blur-md">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2EE59D] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2EE59D]" />
            </span>
            <span className="font-mono-tabular text-[10px] text-[#9AA2B5]">HELD</span>
            <span className="font-mono-tabular text-xs font-semibold text-[#F5F2EB]">
              {hold.years}Y {hold.days}D {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-black/55 px-3 py-1.5 font-mono-tabular text-[11px] font-medium text-[#F5F2EB] backdrop-blur-md transition-colors hover:border-[#F5B942]/60 hover:text-[#F5B942]"
          >
            <Search className="h-3 w-3" />
            <span className="hidden sm:inline">Find #</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute sound' : 'Enable block synth audio'}
            className={`flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
              audioEnabled
                ? 'border-[#F5B942]/60 bg-[#F5B942]/20 text-[#F5B942]'
                : 'border-white/12 bg-black/55 text-[#9AA2B5] hover:text-[#F5F2EB]'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Poetic Real-World Context Whisper */}
        <div className="pointer-events-none mt-3 hidden max-w-xs sm:block">
          <div className="font-mono-tabular text-[9px] uppercase tracking-[0.2em] text-[#FF5E60]">
            MEANWHILE ON EARTH · {wire.tag}
          </div>
          <p className="mt-0.5 font-serif-cinema text-xl leading-tight italic text-[#F5F2EB]/90">
            “{wire.text}”
          </p>
        </div>
      </div>

      {/* CENTER MILESTONE FLASH OVERLAY (Brief cinematic title on #0, #33, Night Flood, #10K, #10,694) */}
      {milestoneBanner && (
        <div
          key={milestoneBanner.key}
          className="milestone-burst pointer-events-none absolute top-24 left-1/2 z-20 -translate-x-1/2 text-center"
        >
          <div className="font-mono-tabular text-[10px] uppercase tracking-[0.28em] text-[#F5B942]">
            ON-CHAIN MILESTONE
          </div>
          <div className="mt-0.5 font-display text-xl font-extrabold tracking-tight text-[#F5F2EB] sm:text-2xl">
            {milestoneBanner.label}
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT SUBTLE HINT */}
      <div className="pointer-events-none absolute bottom-24 left-5 z-20 hidden sm:left-8 md:block">
        <div className="font-serif-cinema text-lg italic text-[#8C94A8]">
          {hoveredSprite
            ? `Click to inspect ${hoveredSprite.label} live on Dogecoin`
            : 'Click any floating artwork — or scroll down for the 3 years after.'}
        </div>
      </div>

      {/* FLOATING TRANSLUCENT CINEMA DOCK (SINGLE ULTRA-SLIM CONTROL BAR) */}
      <div className="absolute right-4 bottom-4 left-4 z-30 mx-auto max-w-[1360px] rounded-2xl border border-white/10 bg-[#080A0F]/82 px-3.5 py-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:right-6 sm:left-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Play / Step / Speed */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (blockIndex >= timeline.totalBlocks - 1) setBlockIndex(0);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5B942] px-3 py-1.5 font-mono-tabular text-[11px] font-bold text-[#050608] transition-colors hover:bg-[#FFC95C]"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
            </button>

            <button
              type="button"
              aria-label="Previous block"
              onClick={() => {
                setIsPlaying(false);
                setBlockIndex((i) => Math.max(0, i - 1));
              }}
              className="rounded-lg border border-white/10 p-1.5 text-[#8C94A8] hover:text-[#F5F2EB]"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next block"
              onClick={() => {
                setIsPlaying(false);
                setBlockIndex((i) => Math.min(timeline.totalBlocks - 1, i + 1));
              }}
              className="rounded-lg border border-white/10 p-1.5 text-[#8C94A8] hover:text-[#F5F2EB]"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <div className="ml-1 flex items-center rounded-lg border border-white/10 bg-black/40 p-0.5 font-mono-tabular">
              {SPEEDS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSpeedId(s.id)}
                  className={`rounded-md px-2 py-1 text-[10px] font-medium transition-colors ${
                    speedId === s.id
                      ? 'bg-white/12 text-[#F5B942]'
                      : 'text-[#8C94A8] hover:text-[#F5F2EB]'
                  }`}
                >
                  {s.id === 'flow' && <Zap className="mr-0.5 inline h-2.5 w-2.5" />}
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Milestone Jumps (includes Black's exact #0, #33 First Dogepunk, #10,694 Last Dogepunk!) */}
          <div className="flex flex-wrap items-center gap-1">
            {MILESTONES.map((m) => {
              const active = Math.abs(currentBlock.height - m.block) <= 4;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => jumpToBlock(m.block)}
                  className={`rounded-md px-2 py-1 font-mono-tabular text-[10px] font-medium transition-colors ${
                    active
                      ? 'bg-[#F5B942]/20 text-[#F5B942] ring-1 ring-[#F5B942]/60'
                      : 'text-[#8C94A8] hover:bg-white/6 hover:text-[#F5F2EB]'
                  }`}
                >
                  {m.short}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onScrollToThread}
              className="ml-1 inline-flex items-center gap-1 rounded-md border border-[#2EE59D]/35 bg-[#2EE59D]/10 px-2.5 py-1 font-mono-tabular text-[10px] font-semibold text-[#2EE59D] transition-colors hover:bg-[#2EE59D]/20"
            >
              <span>3Y SCROLL</span>
              <ChevronDown className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Ultra-Slim Luminous Seismic Scrubber */}
        <div className="mt-2">
          <canvas
            ref={scrubberRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              seekFromPointer(e);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) seekFromPointer(e);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className="block h-[28px] w-full cursor-ew-resize"
          />
        </div>
      </div>
    </section>
  );
}
