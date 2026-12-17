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
import { getWireForBlock } from '../lib/blockEngine';
import {
  fetchInscriptionByNumber,
  getCdnImageUrl,
} from '../lib/inscriptionApi';
import { blockAudio } from '../lib/audioEngine';

const SPEEDS = [
  { id: '1x', label: '1 min/s', ms: 1000, step: 1, autoSkip: false },
  { id: 'flow', label: 'Smart Skip', ms: 850, step: 1, autoSkip: true },
  { id: '5x', label: 'Fast 5×', ms: 200, step: 1, autoSkip: false },
  { id: '25x', label: 'Hyper 25×', ms: 75, step: 2, autoSkip: false },
];

const CHAPTERS = [
  { label: '1. First Art (#0)', block: 4609723 },
  { label: '2. Early Words', block: 4609810 },
  { label: '3. The Night Rush', block: 4610482 },
  { label: '4. Crossing 10,000', block: 4610680 },
  { label: '5. Finish (11,000)', block: 4610872 },
];

function formatTextPayload(text, len) {
  if (!text) return 'Text';
  if (text.includes('\uFFFD')) return `[${len || 1} byte]`;
  return `“${text}”`;
}

function formatHumanUtc(tsMs) {
  const d = new Date(tsMs);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  }) + ' UTC';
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
          ? 'border-[#F5B942]/75 shadow-[0_0_36px_rgba(245,185,66,0.16)]'
          : 'border-[#1F2430] hover:border-[#F5B942]/55'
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
          <span className="mt-1 text-[10px] text-[#7F879B]">Early text</span>
        </div>
      ) : imgUrl && !imgErr ? (
        <img
          src={imgUrl}
          alt={`Artwork #${spec.n}`}
          onError={() => setImgErr(true)}
          className={`pixelated h-full w-full object-contain ${hero ? 'p-3' : 'p-1.5'} transition-transform duration-300 group-hover:scale-105`}
          loading="lazy"
        />
      ) : (
        <span className="font-mono-tabular text-xs text-[#F5B942]">#{spec.n}</span>
      )}

      {/* Clean corner number pill */}
      <span
        className={`absolute bottom-1.5 left-1.5 rounded-md border border-[#1F2430] bg-[#07080B]/90 px-1.5 py-0.5 font-mono-tabular font-semibold text-[#F4F1EA] ${
          hero ? 'text-xs' : 'text-[10px]'
        }`}
      >
        #{spec.n.toLocaleString()}
      </span>

      {spec.held && (
        <span
          title="Never sold — still owned by its original creator"
          className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-md border border-[#2EE59D]/45 bg-[#2EE59D]/18 px-1.5 py-0.5 text-[9px] font-semibold text-[#2EE59D]"
        >
          <ShieldCheck className="h-2.5 w-2.5" />
          {hero ? 'Never sold' : 'Held'}
        </span>
      )}

      {hero && spec.colName && (
        <span className="absolute top-1.5 left-1.5 rounded-md bg-[#F5B942] px-2 py-0.5 text-[10px] font-bold text-[#07080B]">
          {spec.colName === 'Sub 100k' ? 'First Ever' : spec.colName}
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

  // Time-lapse ticker (1 Dogecoin block ≈ 1 real minute)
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

  // Update artwork stream + audio pulse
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
      <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-5 sm:px-6">
        {/* Crystal-Clear Normie Opener */}
        <div className="mb-3.5 flex flex-col justify-between gap-2.5 lg:flex-row lg:items-end">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#F4F1EA] sm:text-3xl lg:text-[34px]">
              THE FIRST <span className="text-[#F5B942]">11,000</span> DOGINALS
            </h1>
            <p className="mt-1 text-sm text-[#9AA2B5]">
              Watch the first 11,000 digital artworks saved onto Dogecoin in one 20-hour night — replayed at <span className="text-[#F4F1EA] font-medium">1 minute per second</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={onJumpToScroll}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-[#1F2430] bg-[#0E1016] px-3.5 py-2 text-xs font-semibold text-[#F4F1EA] transition-colors hover:border-[#F5B942]/50 lg:self-auto"
          >
            <span>See what happened over the next 3 years</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#F5B942]" />
          </button>
        </div>

        {/* Clean Two-Panel Stage: Left = Artworks Arriving Live | Right = All 11,000 Dots */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT 7 COLS: Live Artwork Showcase */}
          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="rounded-2xl border border-[#1F2430] bg-[#0E1016] p-4">
              {/* Simple, human clock & activity header */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    key={pulseKey}
                    className={`rounded-lg border px-2.5 py-1 font-mono-tabular text-xs font-bold ${
                      currentBlock.count > 0
                        ? 'block-flash border-[#F5B942]/70 bg-[#F5B942]/15 text-[#F5B942]'
                        : 'border-[#1F2430] bg-[#141720] text-[#7F879B]'
                    }`}
                  >
                    {currentBlock.count > 0
                      ? `+${currentBlock.count} ${currentBlock.count === 1 ? 'artwork' : 'artworks'}`
                      : 'Quiet minute'}
                  </div>

                  <div>
                    <div className="text-sm font-semibold text-[#F4F1EA]">
                      {formatHumanUtc(currentBlock.tsMs)}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#7F879B]">
                      {currentBlock.act.title} · Dogecoin Block #{currentBlock.height.toLocaleString()}
                    </div>
                  </div>
                </div>

                {currentBlock.count === 0 && nextActiveOffset > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setBlockIndex((i) =>
                        Math.min(timeline.totalBlocks - 1, i + nextActiveOffset)
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#242B3D] bg-[#141824] px-2.5 py-1 text-xs font-medium text-[#F5B942] hover:border-[#F5B942]/50"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>Skip {nextActiveOffset} quiet mins</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#7F879B]">
                    Click any artwork to inspect
                  </span>
                )}
              </div>

              {/* Hero Artwork + 6 Recent Arrivals */}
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

            {/* Clean Real-World Context Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1F2430] bg-[#0D0F15] px-3.5 py-2 text-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded bg-[#FF4D4F]/20 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[#FF6B6D]">
                  {wire.tag}
                </span>
                <span className="truncate text-[#D7DBE6]">{wire.text}</span>
              </div>
              <span className="shrink-0 font-mono-tabular text-[11px] text-[#F5B942]">
                {wire.macro}
              </span>
            </div>
          </div>

          {/* RIGHT 5 COLS: All 11,000 Dots Visual Map */}
          <div className="lg:col-span-5">
            <TapestryCanvas
              timeline={timeline}
              currentBlock={currentBlock}
              onSelectInscription={onInspectInscription}
            />
          </div>
        </div>

        {/* Familiar Video-Player Timeline Scrubber */}
        <div className="mt-3.5 rounded-2xl border border-[#1F2430] bg-[#0E1016] p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* Play / Pause + Speed */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (blockIndex >= timeline.totalBlocks - 1) setBlockIndex(0);
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5B942] px-3.5 py-1.5 text-xs font-bold text-[#07080B] transition-colors hover:bg-[#FFC95C]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                <span>{isPlaying ? 'Pause' : blockIndex >= timeline.totalBlocks - 1 ? 'Replay' : 'Play'}</span>
              </button>

              <div className="flex items-center rounded-lg border border-[#1F2430] bg-[#080A0F] p-0.5">
                <button
                  type="button"
                  aria-label="Previous minute"
                  onClick={() => {
                    setIsPlaying(false);
                    setBlockIndex((i) => Math.max(0, i - 1));
                  }}
                  className="rounded p-1.5 text-[#7F879B] hover:text-[#F4F1EA]"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Next minute"
                  onClick={() => {
                    setIsPlaying(false);
                    setBlockIndex((i) => Math.min(timeline.totalBlocks - 1, i + 1));
                  }}
                  className="rounded p-1.5 text-[#7F879B] hover:text-[#F4F1EA]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center rounded-lg border border-[#1F2430] bg-[#080A0F] p-0.5">
                {SPEEDS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSpeedId(s.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      speedId === s.id
                        ? 'bg-[#202636] text-[#F5B942]'
                        : 'text-[#8C94A8] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {s.id === 'flow' && <Zap className="mr-0.5 inline h-2.5 w-2.5" />}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Plain Story Chapters */}
            <div className="flex flex-wrap items-center gap-1">
              {CHAPTERS.map((m) => {
                const isNear = Math.abs(currentBlock.height - m.block) <= 4;
                return (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => jumpToBlockHeight(m.block)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isNear
                        ? 'border-[#F5B942]/70 bg-[#F5B942]/15 text-[#F5B942]'
                        : 'border-[#1F2430] bg-[#080A0F] text-[#8C94A8] hover:text-[#F4F1EA]'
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
