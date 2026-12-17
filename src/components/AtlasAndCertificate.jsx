import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck, ArrowRightLeft, ExternalLink, Loader2 } from 'lucide-react';
import { computeHoldDuration, pad2, shortAddr } from '../lib/blockEngine';
import { fetchInscriptionByNumber, getCdnImageUrl } from '../lib/inscriptionApi';

const GALLERY_FILTERS = [
  { id: 'all', label: 'ALL 65' },
  { id: 'held', label: '3Y+ HELD' },
  { id: 'genesis', label: 'GENESIS' },
  { id: 'dogecoin-punks', label: 'PUNKS' },
  { id: 'dogesmokes', label: 'SMOKES' },
  { id: 'dopedoges', label: 'DOPE DOGES' },
];

function formatTextMini(text, len) {
  if (!text) return 'TXT';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `"${text}"`;
}

export default function AtlasAndCertificate({
  nowMs,
  timeline,
  onInspectInscription,
}) {
  const [queryNum, setQueryNum] = useState('0');
  const [certRecord, setCertRecord] = useState(() => timeline.anchorMap.get(0) || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [galleryFilter, setGalleryFilter] = useState('all');

  async function lookupNumber(numVal) {
    const parsed = Number.parseInt(String(numVal).replace(/[^0-9]/g, ''), 10);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10999) {
      setError('Enter 0 – 10,999');
      return;
    }
    setQueryNum(String(parsed));
    setError('');
    setLoading(true);
    try {
      const rec = await fetchInscriptionByNumber(parsed);
      setCertRecord(rec);
    } catch (e) {
      setError(`Upstream error (${e.message})`);
    } finally {
      setLoading(false);
    }
  }

  const certHold = useMemo(() => {
    const birthMs = certRecord?.ts ? Date.parse(certRecord.ts) : undefined;
    return computeHoldDuration(nowMs, birthMs);
  }, [nowMs, certRecord]);

  const filteredGallery = useMemo(() => {
    const all = timeline.anchors;
    if (galleryFilter === 'all') return all;
    if (galleryFilter === 'held') return all.filter((a) => a.held);
    if (galleryFilter === 'genesis') {
      return all.filter((a) => a.n < 40 || a.colId === 'sub100k' || !a.colId);
    }
    return all.filter((a) => a.colId === galleryFilter);
  }, [timeline.anchors, galleryFilter]);

  return (
    <section id="inspector" className="bg-[#07080B] py-10 lg:py-12">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* Clean Gallery Header + Live Lookup */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F4F1EA] sm:text-3xl">
              INSCRIPTION <span className="text-[#F5B942]">WALL</span>
            </h2>
            <span className="font-mono-tabular text-xs text-[#7F879B]">
              LIVE LOOKUP #0–10,999
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupNumber(queryNum);
            }}
            className="flex w-full max-w-xs items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#7F879B]" />
              <input
                type="text"
                inputMode="numeric"
                value={queryNum}
                onChange={(e) => setQueryNum(e.target.value)}
                placeholder="#0–10999"
                className="w-full rounded-lg border border-[#1F2430] bg-[#0E1016] py-2 pr-3 pl-8 font-mono-tabular text-xs text-[#F4F1EA] placeholder-[#5A6275] focus:border-[#F5B942] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#F5B942] px-3.5 py-2 font-mono-tabular text-[11px] font-bold text-[#07080B] transition-colors hover:bg-[#FFC95C] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'FETCH'}
            </button>
          </form>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#FF4D4F]/40 bg-[#FF4D4F]/10 px-3 py-2 font-mono-tabular text-xs text-[#FF9B9C]">
            {error}
          </div>
        )}

        {/* Compact Museum Spotlight Strip for Active Looked-Up Inscription */}
        {certRecord && (
          <div className="mb-8 flex flex-col items-center gap-5 rounded-2xl border border-[#1F2430] bg-[#0E1016] p-4 sm:flex-row sm:p-5">
            <div className="relative flex h-44 w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#242B3B] bg-[#07080B] p-3">
              {certRecord.ct?.startsWith('text/') ? (
                <div className="text-center font-mono-tabular">
                  <div className="break-all text-2xl font-bold text-[#F4F1EA]">
                    {formatTextMini(certRecord.text, certRecord.len)}
                  </div>
                  <div className="mt-1 text-[10px] text-[#7F879B]">{certRecord.len}B UTF-8</div>
                </div>
              ) : (
                <img
                  src={getCdnImageUrl(certRecord.id)}
                  alt={`Doginal #${certRecord.n}`}
                  className="pixelated h-full w-full object-contain"
                />
              )}
              <span className="absolute top-2 left-2 rounded bg-[#07080B]/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B942]">
                #{certRecord.n.toLocaleString()}
              </span>
            </div>

            <div className="flex-1 min-w-0 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display text-xl font-bold text-[#F4F1EA] sm:text-2xl">
                    #{certRecord.n.toLocaleString()}
                    {certRecord.itemName ? ` · ${certRecord.itemName} #${certRecord.itemId}` : ''}
                  </h3>
                  {certRecord.held ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2EE59D]/15 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#2EE59D] border border-[#2EE59D]/40">
                      <ShieldCheck className="h-3 w-3" />
                      3Y+ MINTER HOLD
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#528BFF]/15 px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#98BAFF] border border-[#528BFF]/35">
                      <ArrowRightLeft className="h-3 w-3" />
                      TRADED
                    </span>
                  )}
                </div>

                <a
                  href={`https://doggy.market/inscription/${certRecord.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#7F879B] hover:text-[#F5B942]"
                >
                  <span>DOGGY.MARKET</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono-tabular">
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2">
                  <div className="text-[9px] text-[#7F879B]">HOLD AGE</div>
                  <div className="mt-0.5 text-sm font-bold text-[#2EE59D]">
                    {certHold.years}Y {certHold.days}D {pad2(certHold.hours)}:{pad2(certHold.minutes)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2">
                  <div className="text-[9px] text-[#7F879B]">BLOCK</div>
                  <div className="mt-0.5 text-sm font-bold text-[#F4F1EA]">
                    {certRecord.blk?.toLocaleString() || '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2">
                  <div className="text-[9px] text-[#7F879B]">MINTER</div>
                  <div className="mt-0.5 truncate text-xs font-medium text-[#F4F1EA]">
                    {shortAddr(certRecord.minter)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2">
                  <div className="text-[9px] text-[#7F879B]">OWNER</div>
                  <div className={`mt-0.5 truncate text-xs font-medium ${certRecord.held ? 'text-[#2EE59D]' : 'text-[#F4F1EA]'}`}>
                    {shortAddr(certRecord.owner)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {GALLERY_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setGalleryFilter(f.id)}
                className={`rounded-lg px-2.5 py-1 font-mono-tabular text-[10px] font-semibold tracking-wider transition-colors ${
                  galleryFilter === f.id
                    ? 'bg-[#F5B942] text-[#07080B]'
                    : 'border border-[#1F2430] bg-[#0E1016] text-[#7F879B] hover:text-[#F4F1EA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="font-mono-tabular text-[10px] text-[#7F879B]">
            {filteredGallery.length} REAL ON-CHAIN SPECIMENS
          </span>
        </div>

        {/* Pure Artwork Contact Sheet */}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
          {filteredGallery.map((spec) => {
            const isText = spec.ct?.startsWith('text/');
            return (
              <button
                key={spec.n}
                type="button"
                onClick={() => onInspectInscription(spec.n)}
                className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-[#1B202C] bg-[#0B0D13] p-1.5 transition-all hover:-translate-y-0.5 hover:border-[#F5B942]"
              >
                {isText ? (
                  <span className="break-all px-1 text-center font-mono-tabular text-xs font-bold text-[#F4F1EA]">
                    {formatTextMini(spec.text, spec.len)}
                  </span>
                ) : (
                  <img
                    src={getCdnImageUrl(spec.id)}
                    alt={`Doginal #${spec.n}`}
                    className="pixelated h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                )}
                <span className="absolute bottom-1 left-1 rounded bg-[#07080B]/88 px-1 py-0.5 font-mono-tabular text-[9px] font-semibold text-[#F4F1EA]">
                  #{spec.n.toLocaleString()}
                </span>
                {spec.held && (
                  <span
                    title="3Y+ Minter Hold"
                    className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#2EE59D] shadow-[0_0_8px_#2EE59D]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
