import React, { useEffect, useState } from 'react';
import {
  X,
  Loader2,
  ShieldCheck,
  ArrowRightLeft,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  fetchInscriptionByNumber,
  getCdnImageUrl,
} from '../lib/inscriptionApi';
import { computeHoldDuration, pad2, shortAddr } from '../lib/blockEngine';

export default function SpecimenModal({
  inscriptionNum,
  nowMs,
  onClose,
  onSelectNumber,
}) {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (inscriptionNum === null || inscriptionNum === undefined) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    fetchInscriptionByNumber(inscriptionNum)
      .then((rec) => {
        if (active) setRecord(rec);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Live fetch failed');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [inscriptionNum]);

  useEffect(() => {
    if (inscriptionNum === null || inscriptionNum === undefined) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && inscriptionNum > 0) onSelectNumber(inscriptionNum - 1);
      if (e.key === 'ArrowRight' && inscriptionNum < 10999) onSelectNumber(inscriptionNum + 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inscriptionNum, onClose, onSelectNumber]);

  if (inscriptionNum === null || inscriptionNum === undefined) return null;

  const hold = computeHoldDuration(nowMs, record?.ts ? Date.parse(record.ts) : undefined);
  const isText = record?.ct?.startsWith('text/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Live on-chain inspector for Doginal #${inscriptionNum}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#272D3D] bg-[#0E1016] shadow-2xl"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
          <div className="flex items-center gap-2 font-mono-tabular text-xs">
            <span className="font-display text-sm font-bold text-[#F5B942]">
              #{inscriptionNum.toLocaleString()}
            </span>
            <span className="text-[#7F879B]">· ON-CHAIN</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={inscriptionNum <= 0}
              onClick={() => onSelectNumber(Math.max(0, inscriptionNum - 1))}
              className="rounded p-1.5 text-[#8E95A5] hover:bg-[#1C202C] hover:text-[#F2EDE4] disabled:opacity-30"
              title="Previous inscription"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={inscriptionNum >= 10999}
              onClick={() => onSelectNumber(Math.min(10999, inscriptionNum + 1))}
              className="rounded p-1.5 text-[#8E95A5] hover:bg-[#1C202C] hover:text-[#F2EDE4] disabled:opacity-30"
              title="Next inscription"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              title="Close inspector"
              className="ml-1 rounded p-1.5 text-[#8E95A5] hover:bg-[#1C202C] hover:text-[#F2EDE4]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 font-mono-tabular text-xs text-[#8E95A5]">
              <Loader2 className="h-6 w-6 animate-spin text-[#E8B949]" />
              <span>Querying Doginal #{inscriptionNum.toLocaleString()} from api.doggy.market…</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-[#E05A4F]/40 bg-[#E05A4F]/10 p-4 font-mono-tabular text-xs text-[#F4A6A0]">
              Unable to load live record for #{inscriptionNum}: {error}
            </div>
          ) : record ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#222631] bg-[#090A0E] p-4 sm:col-span-5">
                {isText ? (
                  <div className="text-center font-mono-tabular">
                    <div className="text-[10px] text-[#8E95A5]">UTF-8 · {record.len}B</div>
                    <div className="mt-2 break-all text-2xl font-bold text-[#F2EDE4]">
                      {record.text && !record.text.includes('\uFFFD')
                        ? `“${record.text}”`
                        : `[raw ${record.len || 1}B]`}
                    </div>
                  </div>
                ) : (
                  <img
                    src={getCdnImageUrl(record.id)}
                    alt={`Doginal #${record.n}`}
                    className="pixelated aspect-square w-full max-w-[180px] object-contain"
                  />
                )}
              </div>

              <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#1B1F2B] px-2 py-0.5 font-mono-tabular text-[10px] text-[#F2EDE4]">
                      {record.colName || (isText ? 'Genesis Text' : 'OG Doginal')}
                    </span>
                    {record.held ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#34D399]/15 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#34D399]">
                        <ShieldCheck className="h-3 w-3" />
                        3Y+ MINTER HOLD
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-[#5B8DEF]/15 px-2 py-0.5 font-mono-tabular text-[10px] text-[#9EC0FF]">
                        <ArrowRightLeft className="h-3 w-3" />
                        TRANSFERRED
                      </span>
                    )}
                  </div>

                  <dl className="mt-3 space-y-2 font-mono-tabular text-xs">
                    <div className="flex justify-between border-b border-[#1E222E] pb-1.5">
                      <dt className="text-[#8E95A5]">Block Height</dt>
                      <dd className="font-semibold text-[#F2EDE4]">{record.blk?.toLocaleString()}</dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1E222E] pb-1.5">
                      <dt className="text-[#8E95A5]">Inscribed UTC</dt>
                      <dd className="text-[#F2EDE4]">
                        {record.ts ? record.ts.replace('T', ' ').slice(0, 19) : '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1E222E] pb-1.5">
                      <dt className="text-[#8E95A5]">Live Hold Age</dt>
                      <dd className="font-semibold text-[#34D399]">
                        {hold.years}Y {hold.days}D {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1E222E] pb-1.5">
                      <dt className="text-[#8E95A5]">Payload</dt>
                      <dd className="text-[#F2EDE4]">
                        {record.ct} · {record.len}B
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1E222E] pb-1.5">
                      <dt className="text-[#8E95A5]">Minter</dt>
                      <dd className="text-[#F2EDE4]">{shortAddr(record.minter)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#8E95A5]">Owner</dt>
                      <dd className={record.held ? 'text-[#34D399]' : 'text-[#F2EDE4]'}>
                        {shortAddr(record.owner)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={`https://doggy.market/inscription/${record.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8B949]/40 bg-[#E8B949]/10 px-3 py-2 font-mono-tabular text-[11px] font-medium text-[#E8B949] transition-colors hover:bg-[#E8B949]/20"
                >
                  <span>Open on Doggy Market</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
