import React, { useMemo, useState } from 'react';
import { Search, Loader2, ShieldCheck, ArrowRightLeft, ExternalLink } from 'lucide-react';
import { computeHoldDuration, pad2 } from '../lib/blockEngine';
import { fetchInscriptionByNumber, getCdnImageUrl } from '../lib/inscriptionApi';

const FILTERS = [
  { id: 'all', label: 'All 68' },
  { id: 'held', label: 'Never Sold' },
  { id: 'genesis', label: 'First Words & #0' },
  { id: 'dogecoin-punks', label: 'Dogepunks' },
  { id: 'dogesmokes', label: 'Doge Smokes' },
  { id: 'dopedoges', label: 'Dope Doges' },
];

const QUICK = [
  { n: 0, label: '#0 First Doginal' },
  { n: 33, label: '#33 First Dogepunk' },
  { n: 42, label: '#42 Dogepunk' },
  { n: 8800, label: '#8,800 Smoke' },
  { n: 10000, label: '#10,000' },
  { n: 10694, label: '#10,694 Last Dogepunk' },
  { n: 10999, label: '#10,999' },
];

function cleanText(text, len) {
  if (!text) return 'TXT';
  if (text.includes('\uFFFD')) return `[${len || 1}B]`;
  return `“${text}”`;
}

export default function VaultGallery({
  nowMs,
  timeline,
  onInspectInscription,
}) {
  const [queryNum, setQueryNum] = useState('33');
  const [record, setRecord] = useState(() => timeline.anchorMap.get(33) || timeline.anchorMap.get(0));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  async function lookup(val) {
    const parsed = Number.parseInt(String(val).replace(/[^0-9]/g, ''), 10);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10999) {
      setError('Enter any number 0 – 10,999');
      return;
    }
    setQueryNum(String(parsed));
    setError('');
    setLoading(true);
    try {
      const rec = await fetchInscriptionByNumber(parsed);
      setRecord(rec);
    } catch (e) {
      setError(`Could not load live (${e.message})`);
    } finally {
      setLoading(false);
    }
  }

  const hold = useMemo(
    () => computeHoldDuration(nowMs, record?.ts ? Date.parse(record.ts) : undefined),
    [nowMs, record]
  );

  const items = useMemo(() => {
    const all = timeline.anchors;
    if (filter === 'all') return all;
    if (filter === 'held') return all.filter((a) => a.held);
    if (filter === 'genesis') return all.filter((a) => a.n < 33 || a.colId === 'sub100k' || !a.colId);
    return all.filter((a) => a.colId === filter);
  }, [timeline.anchors, filter]);

  return (
    <section id="vault" className="border-t border-white/[0.08] bg-[#050608] py-20">
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8">
        {/* Clean Header + Instant Live Search */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="font-mono-tabular text-[10px] uppercase tracking-[0.26em] text-[#F5B942]">
              PART III · LIVE ON-CHAIN VAULT
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-[#F5F2EB] sm:text-5xl">
              INSPECT ANY OF THE 11,000.
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(queryNum);
            }}
            className="flex w-full max-w-sm items-center gap-2 border-b border-white/20 pb-2 focus-within:border-[#F5B942]"
          >
            <Search className="h-4 w-4 text-[#7C8496]" />
            <input
              type="text"
              inputMode="numeric"
              value={queryNum}
              onChange={(e) => setQueryNum(e.target.value)}
              placeholder="Type # 0 – 10,999"
              className="w-full bg-transparent font-mono-tabular text-sm text-[#F5F2EB] placeholder-[#5A6275] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-[#F5B942] px-4 py-1.5 font-mono-tabular text-[11px] font-bold text-[#050608] transition-colors hover:bg-[#FFC95C]"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'FETCH'}
            </button>
          </form>
        </div>

        {/* One-Click Iconic Milestones */}
        <div className="mt-5 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q.n}
              type="button"
              onClick={() => lookup(q.n)}
              className={`rounded-full px-3 py-1 font-mono-tabular text-[11px] transition-colors ${
                record?.n === q.n
                  ? 'bg-[#F5B942]/20 text-[#F5B942] ring-1 ring-[#F5B942]/60'
                  : 'border border-white/10 text-[#8C94A8] hover:text-[#F5F2EB]'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>

        {error && <div className="mt-4 font-mono-tabular text-xs text-[#FF6B6D]">{error}</div>}

        {/* Frameless Spotlight */}
        {record && (
          <div className="mt-10 flex flex-col items-center gap-8 border-y border-white/[0.08] py-10 sm:flex-row">
            <div className="flex h-48 w-48 shrink-0 items-center justify-center">
              {record.ct?.startsWith('text/') ? (
                <div className="text-center font-display text-4xl font-extrabold text-[#F5F2EB]">
                  {cleanText(record.text, record.len)}
                </div>
              ) : (
                <img
                  src={getCdnImageUrl(record.id)}
                  alt={`Doginal #${record.n}`}
                  className="pixelated h-full w-full object-contain drop-shadow-[0_16px_40px_rgba(245,185,66,0.16)]"
                />
              )}
            </div>

            <div className="w-full min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-display text-2xl font-extrabold text-[#F5F2EB] sm:text-4xl">
                  #{record.n.toLocaleString()}
                  {record.itemName ? ` · ${record.itemName} #${record.itemId}` : ''}
                </h3>
                {record.held ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2EE59D]/15 px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[#2EE59D]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    NEVER SOLD SINCE FEB 2023
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-3 py-1 font-mono-tabular text-[11px] text-[#9AA2B5]">
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    COLLECTOR OWNED
                  </span>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-6 sm:grid-cols-4 font-mono-tabular">
                <div>
                  <div className="text-[10px] uppercase text-[#636B7E]">HOLD AGE</div>
                  <div className="mt-1 text-base font-bold text-[#2EE59D]">
                    {hold.years}y {hold.days}d {pad2(hold.hours)}:{pad2(hold.minutes)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#636B7E]">BLOCK</div>
                  <div className="mt-1 text-base font-semibold text-[#F5F2EB]">
                    #{record.blk?.toLocaleString() || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#636B7E]">COLLECTION</div>
                  <div className="mt-1 truncate text-base font-semibold text-[#F5F2EB]">
                    {record.n === 0 ? 'First Doginal' : record.colName || 'Early Words'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#636B7E]">PROVENANCE</div>
                  <a
                    href={`https://doggy.market/inscription/${record.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-sm text-[#F5B942] hover:underline"
                  >
                    <span>Doggy Market</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="mt-12 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3.5 py-1 font-mono-tabular text-[11px] transition-colors ${
                  filter === f.id
                    ? 'bg-[#F5F2EB] text-[#050608] font-semibold'
                    : 'border border-white/10 text-[#8C94A8] hover:text-[#F5F2EB]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="font-mono-tabular text-[11px] text-[#636B7E]">
            {items.length} real artworks · green dot = never sold
          </span>
        </div>

        {/* Pure Frameless Artwork Grid */}
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
          {items.map((spec) => {
            const isText = spec.ct?.startsWith('text/');
            return (
              <button
                key={spec.n}
                type="button"
                onClick={() => onInspectInscription(spec.n)}
                className="group relative flex flex-col items-center gap-1.5 transition-transform hover:-translate-y-1"
              >
                <div className="relative flex aspect-square w-full items-center justify-center rounded-lg bg-white/[0.025] p-2 transition-colors group-hover:bg-white/[0.06]">
                  {isText ? (
                    <span className="break-all text-center font-display text-xs font-bold text-[#F5F2EB]">
                      {cleanText(spec.text, spec.len)}
                    </span>
                  ) : (
                    <img
                      src={getCdnImageUrl(spec.id)}
                      alt={`Doginal #${spec.n}`}
                      className="pixelated h-full w-full object-contain"
                      loading="lazy"
                    />
                  )}
                  {spec.held && (
                    <span
                      title="Never sold"
                      className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#2EE59D] shadow-[0_0_8px_#2EE59D]"
                    />
                  )}
                </div>
                <span className="font-mono-tabular text-[10px] text-[#636B7E] group-hover:text-[#F5B942]">
                  #{spec.n.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
