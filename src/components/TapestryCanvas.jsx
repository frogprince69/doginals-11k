import React, { useEffect, useRef, useState } from 'react';
import { CATEGORY_META } from '../lib/blockEngine';

const COLS = 110;
const ROWS = 100; // 11,000 dots = 1 dot per Doginal artwork

const FRIENDLY_NAMES = {
  genesis: 'First Art (#0)',
  text: 'Early Words',
  punks: 'Dogecoin Punks',
  smokes: 'Doge Smokes',
  dopedoges: 'Dope Doges',
};

export default function TapestryCanvas({
  timeline,
  currentBlock,
  onSelectInscription,
}) {
  const canvasRef = useRef(null);
  const [hovered, setHovered] = useState(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !timeline) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(260, Math.floor(rect.height));

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#080A0F';
    ctx.fillRect(0, 0, width, height);

    const pad = 8;
    const drawW = width - pad * 2;
    const drawH = height - pad * 2;
    const cellW = drawW / COLS;
    const cellH = drawH / ROWS;
    const gap = cellW >= 4 ? 0.8 : 0.35;

    const minedUpTo = currentBlock.cumulative - 1;
    const activeStart = currentBlock.startNum;
    const activeEnd = currentBlock.endNum;
    const { inscrCategory, anchorMap } = timeline;

    const palette = ['#F5B942', '#F4F1EA', '#528BFF', '#B084FF', '#2EE59D'];

    for (let n = 0; n < 11000; n++) {
      const col = n % COLS;
      const row = (n / COLS) | 0;
      const x = pad + col * cellW;
      const y = pad + row * cellH;
      const w = Math.max(1, cellW - gap);
      const h = Math.max(1, cellH - gap);

      if (n > minedUpTo) {
        ctx.fillStyle = row % 10 === 0 && col % 10 === 0 ? '#1C2232' : '#11141E';
        ctx.fillRect(x, y, w, h);
      } else if (activeStart !== -1 && n >= activeStart && n <= activeEnd) {
        ctx.fillStyle = '#FFF8DE';
        ctx.fillRect(x, y, w + 0.35, h + 0.35);
      } else {
        const cat = inscrCategory[n];
        ctx.fillStyle = palette[cat] || '#528BFF';
        ctx.globalAlpha = anchorMap.has(n) ? 1.0 : 0.78;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 1;
      }
    }

    // 10,000 milestone line
    const tenKRow = Math.floor(10000 / COLS);
    const tenKY = pad + tenKRow * cellH;
    ctx.strokeStyle = 'rgba(245, 185, 66, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pad, tenKY);
    ctx.lineTo(width - pad, tenKY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active minute highlight
    if (activeStart !== -1 && activeEnd !== -1) {
      const sRow = Math.floor(activeStart / COLS);
      const eRow = Math.floor(activeEnd / COLS);
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.95)';
      ctx.lineWidth = 1.4;
      if (sRow === eRow) {
        const sx = pad + (activeStart % COLS) * cellW;
        const ex = pad + ((activeEnd % COLS) + 1) * cellW;
        ctx.strokeRect(sx - 1, pad + sRow * cellH - 1, ex - sx + 2, cellH + 2);
      } else {
        ctx.strokeRect(
          pad - 1,
          pad + sRow * cellH - 1,
          drawW + 2,
          (eRow - sRow + 1) * cellH + 2
        );
      }
    }

    if (hovered !== null) {
      const hCol = hovered.n % COLS;
      const hRow = Math.floor(hovered.n / COLS);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(pad + hCol * cellW - 1.5, pad + hRow * cellH - 1.5, cellW + 3, cellH + 3);
    }
  }, [timeline, currentBlock, hovered]);

  function getCellFromEvent(e) {
    const canvas = canvasRef.current;
    if (!canvas || !timeline) return null;
    const rect = canvas.getBoundingClientRect();
    const pad = 8;
    const relX = e.clientX - rect.left - pad;
    const relY = e.clientY - rect.top - pad;
    const drawW = rect.width - pad * 2;
    const drawH = rect.height - pad * 2;
    if (relX < 0 || relY < 0 || relX >= drawW || relY >= drawH) return null;
    const col = Math.min(COLS - 1, Math.floor((relX / drawW) * COLS));
    const row = Math.min(ROWS - 1, Math.floor((relY / drawH) * ROWS));
    const n = row * COLS + col;
    if (n < 0 || n >= 11000) return null;
    const cat = CATEGORY_META[timeline.inscrCategory[n]];
    return {
      n,
      catColor: cat.color,
      catName: FRIENDLY_NAMES[cat.id] || cat.label,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[#1F2430] bg-[#0E1016] p-4">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <div>
          <span className="font-display text-xs font-bold text-[#F4F1EA]">
            ALL 11,000 ARTWORKS
          </span>
          <span className="ml-2 text-[11px] text-[#7F879B]">
            1 dot = 1 artwork
          </span>
        </div>
        <div className="font-mono-tabular text-xs">
          <span className="font-bold text-[#F4F1EA]">
            {currentBlock.cumulative.toLocaleString()}
          </span>
          <span className="text-[#7F879B]"> / 11,000</span>
          <span className="ml-1.5 font-semibold text-[#F5B942]">
            ({Math.round((currentBlock.cumulative / 11000) * 100)}%)
          </span>
        </div>
      </div>

      <div className="relative flex-1 min-h-[290px] w-full overflow-hidden rounded-xl border border-[#1B202C] bg-[#080A0F]">
        <canvas
          ref={canvasRef}
          onMouseMove={(e) => setHovered(getCellFromEvent(e))}
          onMouseLeave={() => setHovered(null)}
          onClick={(e) => {
            const cell = getCellFromEvent(e);
            if (cell) onSelectInscription(cell.n);
          }}
          className="block h-full w-full cursor-pointer"
        />

        <div className="pointer-events-none absolute right-2 bottom-[9.5%] rounded border border-[#F5B942]/35 bg-[#07080B]/90 px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#F5B942]">
          10,000 mark
        </div>

        {hovered && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border border-[#2C3346] bg-[#090B10]/95 px-2.5 py-1.5 shadow-xl"
            style={{
              left: hovered.x > 210 ? hovered.x - 165 : hovered.x + 12,
              top: hovered.y > 210 ? hovered.y - 52 : hovered.y + 10,
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1EA]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: hovered.catColor }}
              />
              <span>Artwork #{hovered.n.toLocaleString()}</span>
            </div>
            <div className="text-[10px] text-[#9AA2B5]">
              {hovered.catName} · Click to view
            </div>
          </div>
        )}
      </div>

      {/* Simple plain-English legend */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C94A8]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {[
            { label: 'First #0', color: '#F5B942' },
            { label: 'Words', color: '#F4F1EA' },
            { label: 'Punks', color: '#528BFF' },
            { label: 'Smokes', color: '#B084FF' },
            { label: 'Dope Doges', color: '#2EE59D' },
          ].map((m) => (
            <span key={m.label} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: m.color }} />
              {m.label}
            </span>
          ))}
        </div>
        <span className="text-[10px] text-[#F5B942]">Click any dot</span>
      </div>
    </div>
  );
}
