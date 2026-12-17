import React, { useMemo, useState } from 'react';
import { Search, ShieldCheck, ArrowRightLeft, ExternalLink, Loader2 } from 'lucide-react';
import { computeHoldDuration, pad2 } from '../lib/blockEngine';
import { fetchInscriptionByNumber, getCdnImageUrl } from '../lib/inscriptionApi';

const QUICK_PICKS = [
  { n: 0, label: '#0 First Ever' },
  { n: 3, label: '#3 “GM”' },
  { n: 42, label: '#42 Dogepunk' },
  { n: 8800, label: '#8,800 Smoke' },
  { n: 10000, label: '#10,000 Mark' },
  { n: 10999, label: '#10,999 Final' },
];

const GALLERY_FILTERS = [
  { id: 'all', label: 'All 65 Samples' },
  { id: 'held', label: 'Never Sold' },
  { id: 'genesis', label: 'First Words & #0' },
  { id: 'dogecoin-punks', label: 'Punks' },
  { id: 'dogesmokes', label: 'Smokes' },
  { id: 'dopedoges', label: 'Dope Doges' },
];

function formatTextMini(text, len) {
  if (!text) return 'Text';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `“${text}”`;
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
      setError('Enter any number from 0 to 10,999');
      return;
    }
    setQueryNum(String(parsed));
    setError('');
    setLoading(true);
    try {
      const rec = await fetchInscriptionByNumber(parsed);
      setCertRecord(rec);
    } catch (e) {
      setError(`Could not load right now (${e.message})`);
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
        {/* Plain Header + Search */}
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#F4F1EA] sm:text-3xl">
              EXPLORE ALL <span className="text-[#F5B942]">11,000</span>
            </h2>
            <p className="mt-1 text-sm text-[#9AA2B5]">
              Pick any number from 0 to 10,999 to see the real artwork and whether it was ever sold.
            </p>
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
                placeholder="Number 0 – 10,999"
                className="w-full rounded-lg border border-[#1F2430] bg-[#0E1016] py-2 pr-3 pl-8 font-mono-tabular text-xs text-[#F4F1EA] placeholder-[#5A6275] focus:border-[#F5B942] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#F5B942] px-3.5 py-2 text-xs font-bold text-[#07080B] transition-colors hover:bg-[#FFC95C] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Look Up'}
            </button>
          </form>
        </div>

        {/* Easy 1-click picks */}
        <div className="mb-5 flex flex-wrap items-center gap-1.5">
          {QUICK_PICKS.map((q) => (
            <button
              key={q.n}
              type="button"
              onClick={() => lookupNumber(q.n)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                certRecord?.n === q.n
                  ? 'border-[#F5B942]/70 bg-[#F5B942]/15 text-[#F5B942]'
                  : 'border-[#1F2430] bg-[#0E1016] text-[#8C94A8] hover:text-[#F4F1EA]'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#FF4D4F]/40 bg-[#FF4D4F]/10 px-3 py-2 text-xs text-[#FF9B9C]">
            {error}
          </div>
        )}

        {/* Clean Artwork Spotlight */}
        {certRecord && (
          <div className="mb-8 flex flex-col items-center gap-5 rounded-2xl border border-[#1F2430] bg-[#0E1016] p-4 sm:flex-row sm:p-5">
            <div className="relative flex h-44 w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#242B3B] bg-[#07080B] p-3">
              {certRecord.ct?.startsWith('text/') ? (
                <div className="text-center font-mono-tabular">
                  <div className="break-all text-2xl font-bold text-[#F4F1EA]">
                    {formatTextMini(certRecord.text, certRecord.len)}
                  </div>
                  <div className="mt-1 text-[10px] text-[#7F879B]">Early text</div>
                </div>
              ) : (
                <img
                  src={getCdnImageUrl(certRecord.id)}
                  alt={`Artwork #${certRecord.n}`}
                  className="pixelated h-full w-full object-contain"
                />
              )}
              <span className="absolute top-2 left-2 rounded bg-[#07080B]/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B942]">
                #{certRecord.n.toLocaleString()}
              </span>
            </div>

            <div className="w-full min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display text-xl font-bold text-[#F4F1EA] sm:text-2xl">
                    Artwork #{certRecord.n.toLocaleString()}
                    {certRecord.itemName ? ` · ${certRecord.itemName} #${certRecord.itemId}` : ''}
                  </h3>
                  {certRecord.held ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#2EE59D]/40 bg-[#2EE59D]/15 px-3 py-0.5 text-xs font-semibold text-[#2EE59D]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Never sold — still with original creator
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#528BFF]/35 bg-[#528BFF]/15 px-3 py-0.5 text-xs font-medium text-[#98BAFF]">
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Owned by a collector (changed hands)
                    </span>
                  )}
                </div>

                <a
                  href={`https://doggy.market/inscription/${certRecord.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-[#8C94A8] hover:text-[#F5B942]"
                >
                  <span>View on Doggy Market</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2.5">
                  <div className="text-[10px] text-[#7F879B]">Time on Dogecoin</div>
                  <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#2EE59D]">
                    {certHold.years}y {certHold.days}d {pad2(certHold.hours)}:{pad2(certHold.minutes)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2.5">
                  <div className="text-[10px] text-[#7F879B]">Created on</div>
                  <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[#F4F1EA]">
                    {certRecord.ts ? certRecord.ts.slice(0, 10) : '2023-02-24'}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2.5">
                  <div className="text-[10px] text-[#7F879B]">Collection</div>
                  <div className="mt-0.5 truncate text-sm font-semibold text-[#F4F1EA]">
                    {certRecord.colName === 'Sub 100k'
                      ? 'First Ever'
                      : certRecord.colName || (certRecord.ct?.startsWith('text/') ? 'Early Words' : 'Original')}
                  </div>
                </div>
                <div className="rounded-lg border border-[#1B202C] bg-[#080A0F] px-3 py-2.5">
                  <div className="text-[10px] text-[#7F879B]">File size</div>
                  <div className="mt-0.5 font-mono-tabular text-sm font-semibold text-[#F4F1EA]">
                    {certRecord.len?.toLocaleString()} bytes
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Gallery Filters */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {GALLERY_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setGalleryFilter(f.id)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  galleryFilter === f.id
                    ? 'bg-[#F5B942] text-[#07080B]'
                    : 'border border-[#1F2430] bg-[#0E1016] text-[#8C94A8] hover:text-[#F4F1EA]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#7F879B]">
            Showing {filteredGallery.length} real artworks · Green dot = never sold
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
                    alt={`Artwork #${spec.n}`}
                    className="pixelated h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                )}
                <span className="absolute bottom-1 left-1 rounded bg-[#07080B]/88 px-1 py-0.5 font-mono-tabular text-[9px] font-semibold text-[#F4F1EA]">
                  #{spec.n.toLocaleString()}
                </span>
                {spec.held && (
                  <span
                    title="Never sold since Feb 2023"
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
