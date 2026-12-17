import React, { useEffect, useRef } from 'react';
import { CATEGORY_META } from '../lib/blockEngine';

/**
 * Live scrolling block-rate ECG / pulse trace canvas.
 * Shows the last 48 mined blocks as glowing luminous spikes in real time.
 */
export default function BlockPulseCanvas({ timeline, blockIndex }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !timeline) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(46, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#090B10';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal guide
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - 8);
    ctx.lineTo(w, h - 8);
    ctx.stroke();

    const windowSize = 56;
    const startIdx = Math.max(0, blockIndex - windowSize + 1);
    const slice = timeline.blocks.slice(startIdx, blockIndex + 1);
    const stepX = w / windowSize;
    const logMax = Math.log10(timeline.maxBlockCount + 1);

    // Draw polyline ECG + luminous vertical spikes
    ctx.beginPath();
    slice.forEach((b, i) => {
      const slot = windowSize - slice.length + i;
      const x = slot * stepX + stepX * 0.5;
      const norm = b.count > 0 ? Math.log10(b.count + 1) / logMax : 0;
      const y = h - 8 - norm * (h - 14);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Vertical luminous needles for active blocks
    slice.forEach((b, i) => {
      const slot = windowSize - slice.length + i;
      const x = slot * stepX + stepX * 0.5;
      const isHead = i === slice.length - 1;
      const norm = b.count > 0 ? Math.log10(b.count + 1) / logMax : 0;
      const y = h - 8 - norm * (h - 14);
      const color = b.count > 0 ? CATEGORY_META[b.dominantCat]?.color || '#F5B942' : '#2A3142';

      if (b.count > 0) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = isHead ? 1 : 0.45;
        ctx.lineWidth = isHead ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(x, h - 8);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (isHead) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = b.count > 0 ? 'rgba(245, 185, 66, 0.35)' : 'rgba(127, 135, 155, 0.25)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = b.count > 0 ? '#FFF6D6' : '#8E95A5';
        ctx.fill();
      }
    });
  }, [timeline, blockIndex]);

  return (
    <canvas
      ref={canvasRef}
      className="block h-[48px] w-full rounded-lg border border-[#1B202C]"
    />
  );
}
