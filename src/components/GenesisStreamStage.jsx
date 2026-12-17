import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  FastForward,
  ShieldCheck,
  ArrowDown,
  Zap,
} from 'lucide-react';
import TapestryCanvas from './TapestryCanvas';
import SeismicScrubber from './SeismicScrubber';
import BlockPulseCanvas from './BlockPulseCanvas';
import { getWireForBlock } from '../lib/blockEngine';
import {
  fetchInscriptionByNumber,
  getCdnImageUrl,
} from '../lib/inscriptionApi';
import { blockAudio } from '../lib/audioEngine';

const SPEEDS = [
  { id: '1x', label: '1 BLK/S', ms: 1000, step: 1, autoSkip: false },
  { id: 'flow', label: 'FLOW', ms: 850, step: 1, autoSkip: true },
  { id: '5x', label: '5X', ms: 200, step: 1, autoSkip: false },
  { id: '25x', label: '25X', ms: 75, step: 2, autoSkip: false },
];

const JUMP_MARKERS = [
  { label: '#0', block: 4609723 },
  { label: '#1–25', block: 4609810 },
  { label: '#50', block: 4609838 },
  { label: '#700 FLOOD', block: 4610482 },
  { label: '#8.8K', block: 4610662 },
  { label: '#10K', block: 4610680 },
  { label: '#10,999', block: 4610872 },
];

function formatTextPayload(text, len) {
  if (!text) return 'TXT';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `"${text}"`;
}

function ArtTile({ spec, onInspect, hero = false }) {
  const [imgErr, setImgErr] = useState(false);
  const isText = spec.ct && spec.ct.startsWith('text/');
  const imgUrl = !isText && spec.id ? getCdnImageUrl(spec.id) : null;

  return (
    <button
      type="button"
      onClick={() => onInspect(spec.n)}
      className={`tile-pop group relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border bg-[#080A0F] transition-all hover:scale-[1.02] ${
        hero
          ? 'border-[#F5B942]/70 shadow-[0_0_32px_rgba(245,185,66,0.16)]'
          : 'border-[#1F2430] hover:border-[#F5B942]/50'
      }`}
    >
      {isText ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
          <span
            className={`break-all font-mono-tabular font-bold text-[#F4F1EA] ${
              hero ? 'text-3xl sm:text-4xl' : 'text-sm sm:text-base'
            }`}
          >
            {formatTextPayload(spec.text, spec.len)}
          </span>
          <span className="mt-1 font-mono-tabular text-[9px] text-[#7F879B]">
            {spec.len}B UTF-8
          </span>
        </div>
      ) : imgUrl && !imgErr ? (
        <img
          src={imgUrl}
          alt={`Doginal #${spec.n}`}
          onError={() => setImgErr(true)}
          className={`pixelated h-full w-full object-contain ${hero ? 'p-3' : 'p-1.5'} transition-transform duration-300 group-hover:scale-105`}
          loading="lazy"
        />
      ) : (
        <span className="font-mono-tabular text-xs text-[#F5B942]">#{spec.n}</span>
      )}

      {/* Minimal corner overlay pills */}
      <span
        className={`absolute bottom-1.5 left-1.5 rounded bg-[#07080B]/88 px-1.5 py-0.5 font-mono-tabular font-semibold text-[#F4F1EA] border border-[#1F2430] ${
          hero ? 'text-xs' : 'text-[10px]'
        }`}
      >
        #{spec.n.toLocaleString()}
      </span>

      {spec.held && (
        <span
          title="Original Feb 2023 minter still holds"
          className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded bg-[#2EE59D]/20 px-1.5 py-0.5 font-mono-tabular text-[9px] font-semibold text-[#2EE59D] border border-[#2EE59D]/45"
        >
          <ShieldCheck className="h-2.5 w-2.5" />
          3Y+
        </span>
      )}

      {hero && (
        <span className="absolute top-1.5 left-1.5 rounded bg-[#F5B942] px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold text-[#07080B]">
          LIVE
        </span>
      )}
    </button>
  );
}

export default function GenesisStreamStage({
  timeline,
  onInspectInscription,
  onJumpToScroll,
}) {
  const [blockIndex, setBlockIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speedId, setSpeedId] = useState('flow');
  const [recentFeed, setRecentFeed] = useState(() => timeline.anchors.slice(0, 7));
  const [pulseKey, setPulseKey] = useState(0);
  const liveFetchedBlockRef = useRef(new Set());

  const speed = useMemo(
    () => SPEEDS.find((s) => s.id === speedId) || SPEEDS[1],
    [speedId]
  );
  const currentBlock = timeline.blocks[blockIndex] || timeline.blocks[0];
  const wire = useMemo(() => getWireForBlock(currentBlock.height), [currentBlock.height]);

  const nextActiveOffset = useMemo(() => {
    if (currentBlock.count > 0) return 0;
    for (let i = blockIndex + 1; i < timeline.totalBlocks; i++) {
      if (timeline.blocks[i].count > 0) return i - blockIndex;
    }
    return 0;
  }, [blockIndex, currentBlock.count, timeline]);

  // Quasi-realtime block engine
  useEffect(() => {
    if (!isPlaying) return undefined;
    const isQuiet = currentBlock.count === 0;
    const delay = speed.autoSkip && isQuiet ? 40 : speed.ms;

    const timer = setTimeout(() => {
      setBlockIndex((prev) => {
        if (prev >= timeline.totalBlocks - 1) {
          setIsPlaying(false);
          return prev;
        }
        if (speed.autoSkip && timeline.blocks[prev].count === 0) {
          let next = prev;
          for (let k = 0; k < 5 && next < timeline.totalBlocks - 1; k++) {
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

  // Update visual feed + audio pulse on block change
  useEffect(() => {
    const b = timeline.blocks[blockIndex];
    if (!b) return;
    setPulseKey((k) => k + 1);
    blockAudio.playBlock(b.count, b.height);
    if (b.count === 0) return;

    const pushSpecs = (incoming) => {
      setRecentFeed((prev) => {
        const merged = [...incoming, ...prev];
        const seen = new Set();
        return merged
          .filter((x) => {
            if (!x || seen.has(x.n)) return false;
            seen.add(x.n);
            return true;
          })
          .slice(0, 7);
      });
    };

    if (b.specimens && b.specimens.length > 0) {
      pushSpecs(b.specimens.slice(0, 5));
      return;
    }

    const targetNum = b.startNum;
    if (
      targetNum >= 0 &&
      (speedId === '1x' || speedId === 'flow') &&
      !liveFetchedBlockRef.current.has(b.height)
    ) {
      liveFetchedBlockRef.current.add(b.height);
      fetchInscriptionByNumber(targetNum)
        .then((rec) => pushSpecs([rec]))
        .catch(() => {
          const nearest = timeline.anchors.reduce((best, item) =>
            Math.abs(item.n - targetNum) < Math.abs(best.n - targetNum) ? item : best
          );
          if (nearest) pushSpecs([nearest]);
        });
    } else if (targetNum >= 0) {
      const nearest = timeline.anchors.reduce((best, item) =>
        Math.abs(item.n - targetNum) < Math.abs(best.n - targetNum) ? item : best
      );
      if (nearest) pushSpecs([nearest]);
    }
  }, [blockIndex, timeline, speedId]);

  function jumpToBlockHeight(height) {
    const idx = Math.max(0, Math.min(timeline.totalBlocks - 1, height - timeline.firstBlock));
    setBlockIndex(idx);
  }

  const heroSpec = recentFeed[0];
  const trailSpecs = recentFeed.slice(1, 7);

  return (
    <section id="stream" className="dot-matrix-bg relative border-b border-[#1F2430]">
      <div className="mx-auto max-w-[1440px] px-4 pt-3.5 pb-4 sm:px-6">
        {/* Razor-Compact Title Strip — Zero Bloat */}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F4F1EA] sm:text-3xl lg:text-[34px]">
              FIRST <span className="text-[#F5B942]">11K</span>
            </h1>
            <span className="font-mono-tabular text-xs text-[#7F879B]">
              FEB 24–25, 2023 · 20H 23M · 1,150 BLOCKS
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px]">
            <span className="rounded-md border border-[#1F2430] bg-[#0E1016] px-2.5 py-1 text-[#F4F1EA]">
              PEAK <strong className="text-[#B084FF]">{timeline.maxBlockCount}/BLK</strong>
            </span>
            <span className="rounded-md border border-[#1F2430] bg-[#0E1016] px-2.5 py-1 text-[#F4F1EA]">
              3Y+ HELD <strong className="text-[#2EE59D]">22.5%</strong>
            </span>
            <button
              type="button"
              onClick={onJumpToScroll}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FF4D4F]/40 bg-[#FF4D4F]/12 px-2.5 py-1 font-semibold text-[#F4F1EA] transition-colors hover:bg-[#FF4D4F]/22"
            >
              <span>3Y WORLD SCROLL</span>
              <ArrowDown className="h-3 w-3 text-[#FF4D4F]" />
            </button>
          </div>
        </div>

        {/* Visual Dual-Resolution Stage */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* LEFT 7 COLS: Hero Spotlight + Live 6-Tile Art Conveyor + ECG Heartbeat */}
          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="rounded-xl border border-[#1F2430] bg-[#0E1016] p-3.5">
              {/* Top Block Telemetry + ECG */}
              <div className="mb-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
                <div className="flex items-center gap-3 sm:col-span-7">
                  <div
                    key={pulseKey}
                    className={`flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl border font-mono-tabular ${
                      currentBlock.count > 0
                        ? 'block-flash border-[#F5B942]/70 bg-[#F5B942]/15 text-[#F5B942]'
                        : 'border-[#1F2430] bg-[#141720] text-[#7F879B]'
                    }`}
                  >
                    <span className="text-sm font-bold leading-none">
                      {currentBlock.count > 0 ? `+${currentBlock.count}` : '0'}
                    </span>
                    <span className="mt-0.5 text-[8px] uppercase opacity-80">MINT</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-[#F4F1EA] sm:text-lg">
                        #{currentBlock.height.toLocaleString()}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold uppercase"
                        style={{
                          backgroundColor: `${currentBlock.act.color}20`,
                          color: currentBlock.act.color,
                        }}
                      >
                        {currentBlock.act.title}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-[#7F879B]">
                      <span>{currentBlock.utcLabel.slice(5, 19)} UTC</span>
                      {currentBlock.startNum !== -1 && (
                        <span className="text-[#F5B942]">
                          #{currentBlock.startNum.toLocaleString()}
                          {currentBlock.endNum !== currentBlock.startNum
                            ? `–${currentBlock.endNum.toLocaleString()}`
                            : ''}
                        </span>
                      )}
                      {currentBlock.count === 0 && nextActiveOffset > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBlockIndex((i) =>
                              Math.min(timeline.totalBlocks - 1, i + nextActiveOffset)
                            )
                          }
                          className="inline-flex items-center gap-1 rounded bg-[#181C28] px-1.5 py-0.5 text-[10px] text-[#F5B942] hover:bg-[#23293A]"
                        >
                          <FastForward className="h-2.5 w-2.5" />
                          +{nextActiveOffset}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <BlockPulseCanvas timeline={timeline} blockIndex={blockIndex} />
                </div>
              </div>

              {/* BIG VISUAL MOSAIC: 1 Large Hero Spotlight + 6 Live Trailing Pixel-Art Tiles */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                {heroSpec && (
                  <div className="sm:col-span-5">
                    <ArtTile
                      key={`hero-${heroSpec.n}-${pulseKey}`}
                      spec={heroSpec}
                      hero
                      onInspect={onInspectInscription}
                    />
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2.5 sm:col-span-7">
                  {trailSpecs.map((spec) => (
                    <ArtTile
                      key={`trail-${spec.n}`}
                      spec={spec}
                      onInspect={onInspectInscription}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Single-Line World Wire Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FF4D4F]/30 bg-[#140D10] px-3.5 py-2 font-mono-tabular text-[11px]">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded bg-[#FF4D4F] px-1.5 py-0.5 text-[9px] font-bold text-[#07080B]">
                  {wire.tag}
                </span>
                <span className="truncate text-[#F4F1EA]">{wire.text}</span>
              </div>
              <span className="shrink-0 text-[10px] text-[#F5B942]">{wire.macro}</span>
            </div>
          </div>

          {/* RIGHT 5 COLS: Full 11,000-Tile Luminous Canvas Matrix */}
          <div className="lg:col-span-5">
            <TapestryCanvas
              timeline={timeline}
              currentBlock={currentBlock}
              onSelectInscription={onInspectInscription}
            />
          </div>
        </div>

        {/* Bottom Compact Transport + Seismic Waveform */}
        <div className="mt-3 rounded-xl border border-[#1F2430] bg-[#0E1016] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (blockIndex >= timeline.totalBlocks - 1) setBlockIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5B942] px-3 py-1.5 font-mono-tabular text-[11px] font-bold text-[#07080B] transition-colors hover:bg-[#FFC95C]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
              </button>

              <div className="flex items-center rounded-lg border border-[#1F2430] bg-[#080A0F] p-0.5">
                <button
                  type="button"
                  aria-label="Previous block"
                  onClick={() => {
                    setIsPlaying(false);
                    setBlockIndex((i) => Math.max(0, i - 1));
                  }}
                  className="rounded p-1 text-[#7F879B] hover:text-[#F4F1EA]"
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
                  className="rounded p-1 text-[#7F879B] hover:text-[#F4F1EA]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center rounded-lg border border-[#1F2430] bg-[#080A0F] p-0.5 font-mono-tabular">
                {SPEEDS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSpeedId(s.id)}
                    className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                      speedId === s.id
                        ? 'bg-[#202636] text-[#F5B942]'
                        : 'text-[#7F879B] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {s.id === 'flow' && <Zap className="mr-0.5 inline h-2.5 w-2.5" />}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {JUMP_MARKERS.map((m) => {
                const isNear = Math.abs(currentBlock.height - m.block) <= 4;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => jumpToBlockHeight(m.block)}
                    className={`rounded border px-2 py-1 font-mono-tabular text-[10px] font-medium transition-colors ${
                      isNear
                        ? 'border-[#F5B942]/70 bg-[#F5B942]/15 text-[#F5B942]'
                        : 'border-[#1F2430] bg-[#080A0F] text-[#7F879B] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <SeismicScrubber
            timeline={timeline}
            blockIndex={blockIndex}
            onSeekBlock={(idx) => setBlockIndex(idx)}
          />
        </div>
      </div>
    </section>
  );
}
