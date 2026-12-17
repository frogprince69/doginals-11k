import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import { CHRONICLE_EVENTS, MACRO_CURVE_POINTS } from '../data/chronicleTimeline';
import { pad2 } from '../lib/blockEngine';
import { getCdnImageUrl } from '../lib/inscriptionApi';
import WorldPulseMap from './WorldPulseMap';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'milestone', label: 'Hold Years' },
  { id: 'onchain', label: 'Dogecoin' },
  { id: 'geopolitics', label: 'World' },
];

function formatTextClean(text, len) {
  if (!text) return 'TXT';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `“${text}”`;
}

function HairlinePriceArc({ activeDay }) {
  const w = 320;
  const h = 76;
  const maxDay = 1395;
  const maxDoge = 0.5;
  const toX = (d) => 8 + (Math.min(d, maxDay) / maxDay) * (w - 16);
  const toY = (v) => 10 + (1 - Math.min(v, maxDoge) / maxDoge) * (h - 24);

  const line = MACRO_CURVE_POINTS.map(
    (p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.day).toFixed(1)} ${toY(p.doge).toFixed(1)}`
  ).join(' ');

  let dogeAt = MACRO_CURVE_POINTS[0].doge;
  for (let i = 0; i < MACRO_CURVE_POINTS.length - 1; i++) {
    const a = MACRO_CURVE_POINTS[i];
    const b = MACRO_CURVE_POINTS[i + 1];
    if (activeDay >= a.day && activeDay <= b.day) {
      const r = b.day === a.day ? 0 : (activeDay - a.day) / (b.day - a.day);
      dogeAt = a.doge + r * (b.doge - a.doge);
      break;
    }
    if (activeDay > b.day) dogeAt = b.doge;
  }

  const cx = toX(activeDay);
  const cy = toY(dogeAt);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block w-full overflow-visible">
      <line x1="8" y1={h - 14} x2={w - 8} y2={h - 14} stroke="rgba(255,255,255,0.08)" />
      <path d={line} fill="none" stroke="#F5B942" strokeWidth="1.5" strokeOpacity="0.85" />
      <line x1={cx} y1="6" x2={cx} y2={h - 14} stroke="rgba(245,242,235,0.35)" strokeDasharray="2 2" />
      <circle cx={cx} cy={cy} r="3.5" fill="#FFF8DE" stroke="#F5B942" strokeWidth="1.5" />
      {[
        { d: 0, l: '2023' },
        { d: 365, l: '2024' },
        { d: 731, l: '2025' },
        { d: 1096, l: '2026' },
      ].map((y) => (
        <text
          key={y.l}
          x={toX(y.d)}
          y={h - 2}
          textAnchor={y.d === 0 ? 'start' : 'middle'}
          fill="#636B7E"
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          {y.l}
        </text>
      ))}
    </svg>
  );
}

function EditorialSpreadVisual({ ev, timeline, onInspect }) {
  if (ev.visualType === 'filmstrip' && ev.specimenNums?.length) {
    // Include #33 First Dogepunk on genesis filmstrip!
    const nums = ev.id === 'ev-genesis' ? [0, 3, 33, 50, 10694] : ev.specimenNums;
    const specs = nums.map((n) => timeline.anchorMap.get(n)).filter(Boolean);
    return (
      <div className="mt-6 flex flex-wrap items-center gap-4">
        {specs.map((spec) => {
          const isText = spec.ct?.startsWith('text/');
          return (
            <button
              key={spec.n}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect(spec.n);
              }}
              className="group flex flex-col items-center gap-1.5 transition-transform hover:-translate-y-1"
            >
              <div className="flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
                {isText ? (
                  <span className="font-display text-2xl font-extrabold text-[#F5F2EB] group-hover:text-[#F5B942]">
                    {formatTextClean(spec.text, spec.len)}
                  </span>
                ) : (
                  <img
                    src={getCdnImageUrl(spec.id)}
                    alt={`Doginal #${spec.n}`}
                    className="pixelated h-full w-full object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.75)]"
                    loading="lazy"
                  />
                )}
              </div>
              <span className="font-mono-tabular text-[10px] text-[#7C8496] group-hover:text-[#F5B942]">
                #{spec.n.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (ev.visualType === 'sparkline' && ev.sparkline?.length) {
    const pts = ev.sparkline;
    const w = 320;
    const h = 64;
    const path = pts
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i / (pts.length - 1)) * w} ${h - 8 - (v / 100) * (h - 16)}`)
      .join(' ');
    const accent = ev.accent || '#FF494C';
    return (
      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl" style={{ color: accent }}>
            {ev.metricValue}
          </div>
          <div className="mt-1 font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#7C8496]">
            {ev.metricLabel}
          </div>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full max-w-[300px] overflow-visible">
          <path d={path} fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle
            cx={w}
            cy={h - 8 - (pts[pts.length - 1] / 100) * (h - 16)}
            r="4"
            fill="#FFF8DE"
            stroke={accent}
            strokeWidth="2"
          />
        </svg>
      </div>
    );
  }

  if (ev.visualType === 'shockbar' && ev.bars?.length) {
    const accent = ev.accent || '#FF494C';
    return (
      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl" style={{ color: accent }}>
            {ev.metricValue}
          </div>
          <div className="mt-1 font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-[#7C8496]">
            {ev.metricLabel}
          </div>
        </div>
        <div className="flex h-14 items-end gap-2">
          {ev.bars.map((val, idx) => (
            <span
              key={idx}
              className="w-4 rounded-t-[2px]"
              style={{
                height: `${Math.max(16, val)}%`,
                backgroundColor: accent,
                opacity: 0.25 + (idx / ev.bars.length) * 0.75,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (ev.visualType === 'monument') {
    const specs = (ev.specimenNums || []).map((n) => timeline.anchorMap.get(n)).filter(Boolean);
    return (
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="font-display text-5xl font-extrabold tracking-tight text-[#2EE59D] sm:text-6xl">
            {ev.metricValue}
          </div>
          <div className="mt-1 font-mono-tabular text-[11px] uppercase tracking-[0.18em] text-[#79A696]">
            {ev.metricLabel}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {specs.map((spec) => (
            <button
              key={spec.n}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspect(spec.n);
              }}
              className="transition-transform hover:scale-110"
            >
              <img
                src={getCdnImageUrl(spec.id)}
                alt={`Doginal #${spec.n}`}
                className="pixelated h-16 w-16 object-contain drop-shadow-[0_8px_20px_rgba(46,229,157,0.2)]"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return null;
}

export default function GoldenThreadScroll({
  hold,
  timeline,
  onInspectInscription,
}) {
  const [filter, setFilter] = useState('all');
  const [activeEventId, setActiveEventId] = useState(CHRONICLE_EVENTS[0].id);
  const refs = useRef(new Map());

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return CHRONICLE_EVENTS;
    return CHRONICLE_EVENTS.filter((e) => e.track === filter);
  }, [filter]);

  const activeEvent = useMemo(
    () => CHRONICLE_EVENTS.find((e) => e.id === activeEventId) || visibleEvents[0] || CHRONICLE_EVENTS[0],
    [activeEventId, visibleEvents]
  );

  const genesisSpec = timeline.anchorMap.get(0);
  const heldSpecs = useMemo(() => timeline.anchors.filter((a) => a.held).slice(0, 8), [timeline.anchors]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const hits = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => Math.abs(a.boundingClientRect.top - 240) - Math.abs(b.boundingClientRect.top - 240));
        if (hits[0]) {
          const id = hits[0].target.getAttribute('data-ev');
          if (id) setActiveEventId(id);
        }
      },
      { rootMargin: '-20% 0px -45% 0px', threshold: [0.1, 0.45] }
    );
    visibleEvents.forEach((ev) => {
      const el = refs.current.get(ev.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [visibleEvents]);

  return (
    <section id="scroll" className="relative bg-[#050608]">
      {/* THE CAMERA PULL-BACK: 20 HOURS -> 3 YEARS */}
      <div className="mx-auto max-w-[1360px] px-5 pt-24 pb-16 sm:px-8 lg:pt-32 lg:pb-24">
        <div className="font-mono-tabular text-[10px] uppercase tracking-[0.26em] text-[#F5B942]">
          PART II · ZOOM OUT 1,600×
        </div>
        <h2 className="mt-4 font-display text-4xl leading-[0.98] font-extrabold text-[#F5F2EB] sm:text-6xl lg:text-7xl">
          20 HOURS TO CREATE.
          <span className="block font-serif-cinema font-normal italic text-[#F5B942]">
            Three years to hold.
          </span>
        </h2>

        {/* Razor-thin proportional light beam */}
        <div className="mt-10">
          <div className="mb-2 flex items-center justify-between font-mono-tabular text-[11px]">
            <span className="text-[#F5B942]">20h mint (0.06%)</span>
            <span className="text-[#7C8496]">
              {hold.totalDays.toLocaleString()} days held since Feb 24, 2023
            </span>
          </div>
          <div className="relative flex h-[3px] w-full items-center bg-white/10">
            <div className="h-[7px] w-[5px] bg-[#F5B942] shadow-[0_0_18px_#F5B942]" />
            <div className="h-full flex-1 bg-gradient-to-r from-[#F5B942]/60 via-[#528BFF]/40 to-[#2EE59D]" />
          </div>
        </div>

        {/* Whisper-clean Filter Row */}
        <div className="mt-10 flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-4 py-1.5 font-mono-tabular text-[11px] font-medium transition-all ${
                filter === f.id
                  ? 'bg-[#F5F2EB] text-[#050608]'
                  : 'border border-white/12 text-[#8C94A8] hover:border-white/30 hover:text-[#F5F2EB]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* THE GOLDEN THREAD SPLIT — FRAMELESS STICKY LEFT HORIZON + AIRY EDITORIAL SPREADS */}
      <div className="mx-auto max-w-[1360px] px-5 pb-24 sm:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* LEFT 4 COLS: Frameless Sticky World Radar + Price Arc + Unmoved #0 */}
          <aside className="lg:sticky lg:top-10 lg:col-span-4">
            <div className="flex flex-col gap-6">
              <div>
                <div className="font-mono-tabular text-[10px] uppercase tracking-[0.22em] text-[#7C8496]">
                  {activeEvent.displayDate}
                </div>
                <div className="mt-1 font-display text-4xl font-extrabold text-[#F5F2EB] sm:text-5xl">
                  {activeEvent.day === 0 ? 'DAY 0' : `DAY ${activeEvent.day.toLocaleString()}`}
                </div>
                <div className="mt-1 font-mono-tabular text-xs text-[#F5B942]">
                  DOGE {activeEvent.dogePrice} · BTC {activeEvent.btcPrice}
                </div>
              </div>

              <WorldPulseMap activeEvent={activeEvent} allEvents={CHRONICLE_EVENTS} />

              <div>
                <div className="mb-1 flex justify-between font-mono-tabular text-[10px] text-[#7C8496]">
                  <span>DOGECOIN (2023–2026)</span>
                  <span className="text-[#F5F2EB]">+{activeEvent.blocksBuried.toLocaleString()} blks</span>
                </div>
                <HairlinePriceArc activeDay={activeEvent.day} />
              </div>

              {genesisSpec && (
                <button
                  type="button"
                  onClick={() => onInspectInscription(0)}
                  className="group flex items-center gap-3.5 border-t border-white/10 pt-5 text-left"
                >
                  <img
                    src={getCdnImageUrl(genesisSpec.id)}
                    alt="Doginal #0"
                    className="soft-float pixelated h-14 w-14 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[#F5F2EB] group-hover:text-[#F5B942]">
                      <span>#0 NEVER SOLD</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#7C8496]" />
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 font-mono-tabular text-[11px] text-[#2EE59D]">
                      <ShieldCheck className="h-3 w-3" />
                      <span>
                        {hold.years}y {hold.days}d {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
                      </span>
                    </div>
                  </div>
                </button>
              )}
            </div>
          </aside>

          {/* RIGHT 8 COLS: The Luminous Golden Thread & Full-Width Editorial Spreads */}
          <div className="relative lg:col-span-8 lg:pl-10">
            {/* The Golden Vertical Thread */}
            <div className="absolute top-0 bottom-0 left-0 hidden w-px bg-gradient-to-b from-[#F5B942] via-white/15 to-[#2EE59D] lg:block" />

            <div className="divide-y divide-white/[0.07]">
              {visibleEvents.map((ev) => {
                const isActive = ev.id === activeEvent.id;
                const dotColor =
                  ev.track === 'geopolitics'
                    ? '#FF494C'
                    : ev.track === 'milestone'
                      ? '#2EE59D'
                      : '#F5B942';

                return (
                  <article
                    key={ev.id}
                    data-ev={ev.id}
                    ref={(el) => {
                      if (el) refs.current.set(ev.id, el);
                      else refs.current.delete(ev.id);
                    }}
                    onClick={() => setActiveEventId(ev.id)}
                    className={`relative py-12 transition-opacity duration-500 first:pt-2 ${
                      isActive ? 'opacity-100' : 'opacity-45 hover:opacity-85'
                    }`}
                  >
                    {/* Thread node pip */}
                    <span
                      className="absolute top-14 -left-[45px] hidden h-2.5 w-2.5 rounded-full transition-transform lg:block"
                      style={{
                        backgroundColor: dotColor,
                        transform: isActive ? 'scale(1.5)' : 'scale(1)',
                        boxShadow: isActive ? `0 0 16px ${dotColor}` : 'none',
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-3 font-mono-tabular text-[10px] uppercase tracking-[0.2em]">
                      <span style={{ color: dotColor }} className="font-semibold">
                        {ev.era}
                      </span>
                      <span className="text-[#636B7E]">·</span>
                      <span className="text-[#8C94A8]">{ev.displayDate}</span>
                      <span className="text-[#636B7E]">·</span>
                      <span className="text-[#8C94A8]">{ev.region}</span>
                    </div>

                    <h3 className="mt-3 font-serif-cinema text-3xl leading-[1.08] italic text-[#F5F2EB] sm:text-5xl">
                      {ev.title}
                    </h3>

                    <p className="mt-2.5 max-w-xl font-sans text-sm leading-relaxed text-[#949CB0]">
                      {ev.caption}
                    </p>

                    <EditorialSpreadVisual
                      ev={ev}
                      timeline={timeline}
                      onInspect={onInspectInscription}
                    />
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* GRAND FINALE MONUMENT: LIVE 3-YEAR HOLD CLOCK + UNMOVED CONSTELLATION */}
      <div className="border-t border-white/[0.08] bg-gradient-to-b from-[#050608] via-[#070C0B] to-[#050608] py-24 text-center">
        <div className="mx-auto max-w-4xl px-5">
          <div className="font-mono-tabular text-[10px] uppercase tracking-[0.3em] text-[#2EE59D]">
            STILL TICKING ON DOGECOIN
          </div>
          <div className="mt-4 font-display text-4xl font-extrabold tracking-tight text-[#F5F2EB] sm:text-6xl lg:text-7xl">
            {hold.years}Y · {hold.days}D · {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
          </div>
          <p className="mt-3 font-serif-cinema text-2xl italic text-[#9AA2B5] sm:text-3xl">
            +{hold.estBlocksBuried.toLocaleString()} blocks stacked above Block 4,609,723.
          </p>

          {/* Floating Constellation of Still-Unmoved Feb 2023 Relics */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-5 sm:gap-7">
            {heldSpecs.map((spec) => {
              const isText = spec.ct?.startsWith('text/');
              return (
                <button
                  key={spec.n}
                  type="button"
                  onClick={() => onInspectInscription(spec.n)}
                  className="group flex flex-col items-center gap-1.5 transition-transform hover:-translate-y-1.5"
                >
                  <div className="flex h-16 w-16 items-center justify-center sm:h-20 sm:w-20">
                    {isText ? (
                      <span className="font-display text-xl font-extrabold text-[#F5F2EB] group-hover:text-[#2EE59D]">
                        {formatTextClean(spec.text, spec.len)}
                      </span>
                    ) : (
                      <img
                        src={getCdnImageUrl(spec.id)}
                        alt={`Doginal #${spec.n}`}
                        className="pixelated h-full w-full object-contain drop-shadow-[0_0_20px_rgba(46,229,157,0.2)]"
                        loading="lazy"
                      />
                    )}
                  </div>
                  <span className="font-mono-tabular text-[10px] text-[#2EE59D]">
                    #{spec.n}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
