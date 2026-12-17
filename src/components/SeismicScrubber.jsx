import React, { useEffect, useRef } from 'react';
import { GENESIS_ACTS } from '../data/chronicleTimeline';

export default function SeismicScrubber({
  timeline,
  blockIndex,
  onSeekBlock,
}) {
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !timeline) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(40, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#080A0F';
    ctx.fillRect(0, 0, w, h);

    const { blocks, totalBlocks, maxBlockCount, firstBlock } = timeline;
    const barW = w / totalBlocks;
    const logMax = Math.log10(maxBlockCount + 1);
    const palette = ['#F5B942', '#F4F1EA', '#528BFF', '#B084FF', '#2EE59D'];

    GENESIS_ACTS.forEach((act, idx) => {
      const sx = ((act.blockStart - firstBlock) / totalBlocks) * w;
      const ex = ((act.blockEnd - firstBlock + 1) / totalBlocks) * w;
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent';
      ctx.fillRect(sx, 0, ex - sx, h);
    });

    for (let i = 0; i < totalBlocks; i++) {
      const b = blocks[i];
      const x = i * barW;
      const played = i <= blockIndex;

      if (b.count === 0) {
        ctx.fillStyle = played ? 'rgba(127, 135, 155, 0.22)' : 'rgba(127, 135, 155, 0.07)';
        ctx.fillRect(x, h - 3, Math.max(1, barW), 2);
      } else {
        const norm = Math.log10(b.count + 1) / logMax;
        const barH = Math.max(4, norm * (h - 8));
        ctx.fillStyle = palette[b.dominantCat] || '#F5B942';
        ctx.globalAlpha = played ? 0.94 : 0.25;
        ctx.fillRect(x, h - 1 - barH, Math.max(1.2, barW), barH);
        ctx.globalAlpha = 1;
      }
    }

    const px = ((blockIndex + 0.5) / totalBlocks) * w;
    ctx.fillStyle = '#F5B942';
    ctx.fillRect(px - 1, 0, 2, h);
    ctx.beginPath();
    ctx.arc(px, 4, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF8DE';
    ctx.fill();
  }, [timeline, blockIndex]);

  function seekFromPointer(e) {
    const canvas = canvasRef.current;
    if (!canvas || !timeline) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.min(timeline.totalBlocks - 1, Math.floor(ratio * timeline.totalBlocks));
    onSeekBlock(idx);
  }

  return (
    <div className="select-none">
      <div className="overflow-hidden rounded-lg border border-[#1B202C] bg-[#080A0F]">
        <canvas
          ref={canvasRef}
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
          className="block h-[42px] w-full cursor-ew-resize"
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#7F879B]">
        <span>Start: Feb 24, 7:45 AM</span>
        <span className="hidden sm:inline">Drag timeline to scrub the 20-hour night (taller bars = bigger rush)</span>
        <span>End: Feb 25, 4:09 AM</span>
      </div>
    </div>
  );
}
