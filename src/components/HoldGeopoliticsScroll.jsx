import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import { CHRONICLE_EVENTS, MACRO_CURVE_POINTS } from '../data/chronicleTimeline';
import { pad2, shortAddr } from '../lib/blockEngine';
import { getCdnImageUrl } from '../lib/inscriptionApi';
import WorldPulseMap from './WorldPulseMap';

const FILTERS = [
  { id: 'all', label: 'ALL' },
  { id: 'milestone', label: 'HOLD' },
  { id: 'onchain', label: 'DOGINALS' },
  { id: 'geopolitics', label: 'WORLD' },
];

function formatTextMini(text, len) {
  if (!text) return 'TXT';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `"${text}"`;
}

function MacroArcSvg({ activeDay }) {
  const width = 360;
  const height = 96;
  const padX = 12;
  const padTop = 12;
  const padBot = 20;
  const maxDay = 1395;
  const maxDoge = 0.5;

  const toX = (day) => padX + (Math.min(day, maxDay) / maxDay) * (width - padX * 2);
  const toY = (doge) => padTop + (1 - Math.min(doge, maxDoge) / maxDoge) * (height - padTop - padBot);

  const linePath = MACRO_CURVE_POINTS.map(
    (p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.day).toFixed(1)} ${toY(p.doge).toFixed(1)}`
  ).join(' ');
  const areaPath = `${linePath} L ${toX(MACRO_CURVE_POINTS[MACRO_CURVE_POINTS.length - 1].day).toFixed(1)} ${(height - padBot).toFixed(1)} L ${toX(0).toFixed(1)} ${(height - padBot).toFixed(1)} Z`;

  let interpDoge = MACRO_CURVE_POINTS[0].doge;
  for (let i = 0; i < MACRO_CURVE_POINTS.length - 1; i++) {
    const a = MACRO_CURVE_POINTS[i];
    const b = MACRO_CURVE_POINTS[i + 1];
    if (activeDay >= a.day && activeDay <= b.day) {
      const r = b.day === a.day ? 0 : (activeDay - a.day) / (b.day - a.day);
      interpDoge = a.doge + r * (b.doge - a.doge);
      break;
    }
    if (activeDay > b.day) interpDoge = b.doge;
  }

  const cx = toX(activeDay);
  const cy = toY(interpDoge);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full">
      <defs>
        <linearGradient id="cleanDogeArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5B942" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F5B942" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[
        { day: 0, label: '23' },
        { day: 365, label: 'YR1' },
        { day: 731, label: 'YR2' },
        { day: 1096, label: 'YR3' },
      ].map((m) => (
        <g key={m.label}>
          <line
            x1={toX(m.day)}
            y1={padTop}
            x2={toX(m.day)}
            y2={height - padBot}
            stroke="#1B202C"
            strokeDasharray="2 3"
          />
          <text
            x={toX(m.day)}
            y={height - 5}
            textAnchor={m.day === 0 ? 'start' : 'middle'}
            fill="#6C7489"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            {m.label}
          </text>
        </g>
      ))}

      <path d={areaPath} fill="url(#cleanDogeArea)" />
      <path d={linePath} fill="none" stroke="#F5B942" strokeWidth="1.6" />
      <line x1={cx} y1={padTop - 2} x2={cx} y2={height - padBot} stroke="#F4F1EA" strokeOpacity="0.45" />
      <circle cx={cx} cy={cy} r="3.4" fill="#FFF8DE" stroke="#F5B942" strokeWidth="1.6" />
    </svg>
  );
}

function CardVisualPlate({ ev, timeline, onInspect }) {
  if (ev.visualType === 'filmstrip' && ev.specimenNums?.length) {
    const specs = ev.specimenNums
      .map((num) => timeline.anchorMap.get(num))
      .filter(Boolean);
    return (
      <div className="mt-4 flex items-center gap-2.5">
        <div className="grid flex-1 grid-cols-5 gap-2">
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
                className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-[#1F2430] bg-[#080A0F] p-1 transition-all hover:scale-105 hover:border-[#F5B942]"
              >
                {isText ? (
                  <span className="font-mono-tabular text-xs font-bold text-[#F4F1EA]">
                    {formatTextMini(spec.text, spec.len)}
                  </span>
                ) : (
                  <img
                    src={getCdnImageUrl(spec.id)}
                    alt={`Doginal #${spec.n}`}
                    className="pixelated h-full w-full object-contain"
                    loading="lazy"
                  />
                )}
                <span className="absolute right-0.5 bottom-0.5 rounded bg-[#07080B]/85 px-1 font-mono-tabular text-[8px] text-[#F5B942]">
                  #{spec.n}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (ev.visualType === 'sparkline' && ev.sparkline?.length) {
    const pts = ev.sparkline;
    const w = 220;
    const h = 48;
    const path = pts
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i / (pts.length - 1)) * w} ${h - 6 - (v / 100) * (h - 12)}`)
      .join(' ');
    const accent = ev.accent || '#FF4D4F';
    return (
      <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-[#1B202C] bg-[#080A0F] px-4 py-3">
        <div>
          <div className="font-display text-2xl font-bold" style={{ color: accent }}>
            {ev.metricValue}
          </div>
          <div className="font-mono-tabular text-[10px] tracking-wider text-[#7F879B]">
            {ev.metricLabel}
          </div>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-44 shrink-0 overflow-visible">
          <path d={path} fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle
            cx={w}
            cy={h - 6 - (pts[pts.length - 1] / 100) * (h - 12)}
            r="3.2"
            fill="#FFF8DE"
            stroke={accent}
            strokeWidth="1.6"
          />
        </svg>
      </div>
    );
  }

  if (ev.visualType === 'shockbar' && ev.bars?.length) {
    const accent = ev.accent || '#FF4D4F';
    return (
      <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-[#1B202C] bg-[#080A0F] px-4 py-3">
        <div>
          <div className="font-display text-2xl font-bold" style={{ color: accent }}>
            {ev.metricValue}
          </div>
          <div className="font-mono-tabular text-[10px] tracking-wider text-[#7F879B]">
            {ev.metricLabel}
          </div>
        </div>
        <div className="flex h-11 items-end gap-1.5">
          {ev.bars.map((val, idx) => (
            <span
              key={idx}
              className="w-3 rounded-t-sm"
              style={{
                height: `${Math.max(18, val)}%`,
                backgroundColor: accent,
                opacity: 0.3 + (idx / ev.bars.length) * 0.7,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (ev.visualType === 'monument') {
    const specs = (ev.specimenNums || [])
      .map((num) => timeline.anchorMap.get(num))
      .filter(Boolean);
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#2EE59D]/30 bg-[#0A1412] px-4 py-3.5">
        <div className="flex-1 min-w-[160px]">
          <div className="font-display text-2xl font-bold text-[#2EE59D]">
            {ev.metricValue}
          </div>
          <div className="font-mono-tabular text-[10px] tracking-wider text-[#90B7AA]">
            {ev.metricLabel}
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#152924]">
            <div
              className="h-full rounded-full bg-[#2EE59D]"
              style={{ width: `${ev.pct || 100}%` }}
            />
          </div>
        </div>
        {specs.length > 0 && (
          <div className="flex items-center gap-2">
            {specs.map((spec) => (
              <button
                key={spec.n}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect(spec.n);
                }}
                className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-[#2EE59D]/40 bg-[#07080B] p-1 transition-transform hover:scale-105"
              >
                <img
                  src={getCdnImageUrl(spec.id)}
                  alt={`Doginal #${spec.n}`}
                  className="pixelated h-full w-full object-contain"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return null;
}

export default function HoldGeopoliticsScroll({
  hold,
  timeline,
  onInspectInscription,
}) {
  const [filter, setFilter] = useState('all');
  const [activeEventId, setActiveEventId] = useState(CHRONICLE_EVENTS[0].id);
  const cardRefs = useRef(new Map());

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return CHRONICLE_EVENTS;
    return CHRONICLE_EVENTS.filter((e) => e.track === filter);
  }, [filter]);

  const activeEvent = useMemo(
    () => CHRONICLE_EVENTS.find((e) => e.id === activeEventId) || visibleEvents[0] || CHRONICLE_EVENTS[0],
    [activeEventId, visibleEvents]
  );

  const genesisSpec = timeline.anchorMap.get(0);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => Math.abs(a.boundingClientRect.top - 220) - Math.abs(b.boundingClientRect.top - 220));
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-event-id');
          if (id) setActiveEventId(id);
        }
      },
      { rootMargin: '-22% 0px -48% 0px', threshold: [0.1, 0.4, 0.7] }
    );

    visibleEvents.forEach((ev) => {
      const el = cardRefs.current.get(ev.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [visibleEvents]);

  return (
    <section id="scroll" className="relative border-b border-[#1F2430] bg-[#07080B]">
      {/* Minimal Scale Transition Bar */}
      <div className="border-b border-[#1F2430] bg-[#0A0C11]">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F4F1EA] sm:text-3xl">
              3-YEAR <span className="text-[#F5B942]">HOLD</span> × WORLD
            </h2>
            <span className="font-mono-tabular text-xs text-[#7F879B]">
              20H MINT (0.06%) → {hold.totalDays.toLocaleString()}D HELD
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider transition-colors ${
                  filter === f.id
                    ? 'bg-[#F5B942] text-[#07080B]'
                    : 'border border-[#1F2430] bg-[#0E1016] text-[#7F879B] hover:text-[#F4F1EA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Twin-Pane Visual Scrollytelling */}
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* LEFT 5 COLS: Sticky Visual Telemetry Stage (World Map + Macro Arc + #0 Sentinel) */}
          <aside className="lg:sticky lg:top-20 lg:col-span-5">
            <div className="flex flex-col gap-3.5 rounded-2xl border border-[#1F2430] bg-[#0E1016] p-4">
              {/* Day + Blocks Big Display */}
              <div className="flex items-end justify-between gap-2 px-1">
                <div>
                  <div className="font-mono-tabular text-[10px] tracking-[0.16em] text-[#7F879B]">
                    {activeEvent.displayDate}
                  </div>
                  <div className="font-display text-3xl font-extrabold text-[#F4F1EA] sm:text-4xl">
                    DAY {activeEvent.day.toLocaleString()}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-[10px] text-[#7F879B]">BLOCKS ABOVE #0</div>
                  <div className="text-base font-bold text-[#F5B942]">
                    +{activeEvent.blocksBuried.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* LIVE PULSING WORLD GEOPOLITICS MAP */}
              <WorldPulseMap activeEvent={activeEvent} allEvents={CHRONICLE_EVENTS} />

              {/* DOGE Macro Arc */}
              <div className="rounded-xl border border-[#1B202C] bg-[#080A0F] px-3 pt-2.5 pb-1">
                <div className="mb-1 flex items-center justify-between font-mono-tabular text-[10px]">
                  <span className="text-[#7F879B]">DOGE ARC</span>
                  <span className="text-[#F4F1EA]">
                    DOGE <strong className="text-[#F5B942]">{activeEvent.dogePrice}</strong> · BTC {activeEvent.btcPrice}
                  </span>
                </div>
                <MacroArcSvg activeDay={activeEvent.day} />
              </div>

              {/* Compact Unmoved Sentinel #0 + Live Hold Clock */}
              {genesisSpec && (
                <button
                  type="button"
                  onClick={() => onInspectInscription(0)}
                  className="group flex items-center gap-3 rounded-xl border border-[#1B202C] bg-[#080A0F] p-2.5 text-left transition-colors hover:border-[#F5B942]/50"
                >
                  <img
                    src={getCdnImageUrl(genesisSpec.id)}
                    alt="Doginal #0"
                    className="pixelated h-12 w-12 shrink-0 rounded-lg border border-[#F5B942]/40 bg-[#07080B] object-contain p-1"
                  />
                  <div className="min-w-0 flex-1 font-mono-tabular">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#F4F1EA]">#0 UNMOVED</span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#2EE59D]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[#2EE59D]">
                        <ShieldCheck className="h-2.5 w-2.5" />
                        {hold.years}Y {hold.days}D {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#7F879B]">
                      {shortAddr(genesisSpec.owner)} · 0 TRANSFERS
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#7F879B] group-hover:text-[#F5B942]" />
                </button>
              )}
            </div>
          </aside>

          {/* RIGHT 7 COLS: Visual Scroll Plates — Minimal Words, Pure Signal */}
          <div className="relative lg:col-span-7">
            <div className="absolute top-3 bottom-3 left-3 w-px bg-gradient-to-b from-[#F5B942] via-[#1F2430] to-[#2EE59D]" />

            <div className="flex flex-col gap-4">
              {visibleEvents.map((ev) => {
                const isActive = ev.id === activeEvent.id;
                const dotColor =
                  ev.track === 'geopolitics'
                    ? '#FF4D4F'
                    : ev.track === 'milestone'
                      ? '#2EE59D'
                      : '#F5B942';

                return (
                  <article
                    key={ev.id}
                    data-event-id={ev.id}
                    ref={(el) => {
                      if (el) cardRefs.current.set(ev.id, el);
                      else cardRefs.current.delete(ev.id);
                    }}
                    onClick={() => setActiveEventId(ev.id)}
                    className={`relative pl-9 transition-opacity duration-300 ${
                      isActive ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <span
                      className={`absolute top-6 left-[7px] h-2.5 w-2.5 rounded-full border-2 border-[#07080B] transition-transform ${
                        isActive ? 'scale-125' : 'scale-100'
                      }`}
                      style={{
                        backgroundColor: dotColor,
                        boxShadow: isActive ? `0 0 0 4px ${dotColor}30` : 'none',
                      }}
                    />

                    <div
                      className={`rounded-2xl border p-4 transition-all sm:p-5 ${
                        isActive
                          ? 'border-[#2E3548] bg-[#0F121A]'
                          : 'border-[#191D28] bg-[#0B0D13]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10px]">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded px-1.5 py-0.5 font-bold"
                            style={{ backgroundColor: `${dotColor}22`, color: dotColor }}
                          >
                            {ev.era}
                          </span>
                          <span className="text-[#7F879B]">{ev.displayDate}</span>
                        </div>
                        <span className="text-[#7F879B]">
                          DAY <strong className="text-[#F4F1EA]">{ev.day}</strong> · DOGE{' '}
                          <strong className="text-[#F5B942]">{ev.dogePrice}</strong>
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold leading-snug text-[#F4F1EA] sm:text-xl">
                        {ev.title}
                      </h3>

                      <p className="mt-1 text-xs text-[#949CB0]">{ev.caption}</p>

                      <CardVisualPlate
                        ev={ev}
                        timeline={timeline}
                        onInspect={onInspectInscription}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
