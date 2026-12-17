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
        if (active) setError(err.message || 'Could not load live data');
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
        aria-label={`Artwork #${inscriptionNum} details`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#272D3D] bg-[#0E1016] shadow-2xl"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#1F2430] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-bold text-[#F5B942]">
              Artwork #{inscriptionNum.toLocaleString()}
            </span>
            <span className="text-xs text-[#7F879B]">of 11,000</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={inscriptionNum <= 0}
              onClick={() => onSelectNumber(Math.max(0, inscriptionNum - 1))}
              className="rounded p-1.5 text-[#8C94A8] hover:bg-[#1C202C] hover:text-[#F4F1EA] disabled:opacity-30"
              title="Previous artwork"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={inscriptionNum >= 10999}
              onClick={() => onSelectNumber(Math.min(10999, inscriptionNum + 1))}
              className="rounded p-1.5 text-[#8C94A8] hover:bg-[#1C202C] hover:text-[#F4F1EA] disabled:opacity-30"
              title="Next artwork"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="ml-1 rounded p-1.5 text-[#8C94A8] hover:bg-[#1C202C] hover:text-[#F4F1EA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-xs text-[#8C94A8]">
              <Loader2 className="h-6 w-6 animate-spin text-[#F5B942]" />
              <span>Loading Artwork #{inscriptionNum.toLocaleString()} from Dogecoin…</span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-[#FF4D4F]/40 bg-[#FF4D4F]/10 p-4 text-xs text-[#FF9B9C]">
              Could not load Artwork #{inscriptionNum}: {error}
            </div>
          ) : record ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
              <div className="flex flex-col items-center justify-center rounded-xl border border-[#1F2430] bg-[#080A0F] p-4 sm:col-span-5">
                {isText ? (
                  <div className="text-center font-mono-tabular">
                    <div className="text-[10px] text-[#7F879B]">Early text ({record.len}B)</div>
                    <div className="mt-2 break-all text-2xl font-bold text-[#F4F1EA]">
                      {record.text && !record.text.includes('\uFFFD')
                        ? `“${record.text}”`
                        : `[${record.len || 1} byte]`}
                    </div>
                  </div>
                ) : (
                  <img
                    src={getCdnImageUrl(record.id)}
                    alt={`Artwork #${record.n}`}
                    className="pixelated aspect-square w-full max-w-[180px] object-contain"
                  />
                )}
              </div>

              <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#1B1F2B] px-2 py-0.5 text-[11px] font-medium text-[#F4F1EA]">
                      {record.colName === 'Sub 100k'
                        ? 'First Ever'
                        : record.colName || (isText ? 'Early Words' : 'Original')}
                    </span>
                    {record.held ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#2EE59D]/15 px-2 py-0.5 text-[11px] font-semibold text-[#2EE59D]">
                        <ShieldCheck className="h-3 w-3" />
                        Never sold
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-[#528BFF]/15 px-2 py-0.5 text-[11px] text-[#98BAFF]">
                        <ArrowRightLeft className="h-3 w-3" />
                        Changed hands
                      </span>
                    )}
                  </div>

                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between border-b border-[#1B202C] pb-1.5">
                      <dt className="text-[#8C94A8]">Saved on</dt>
                      <dd className="font-mono-tabular text-[#F4F1EA]">
                        {record.ts ? record.ts.replace('T', ' ').slice(0, 19) + ' UTC' : '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1B202C] pb-1.5">
                      <dt className="text-[#8C94A8]">Age</dt>
                      <dd className="font-mono-tabular font-semibold text-[#2EE59D]">
                        {hold.years}y {hold.days}d {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1B202C] pb-1.5">
                      <dt className="text-[#8C94A8]">Dogecoin Block</dt>
                      <dd className="font-mono-tabular text-[#F4F1EA]">#{record.blk?.toLocaleString()}</dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1B202C] pb-1.5">
                      <dt className="text-[#8C94A8]">File size</dt>
                      <dd className="font-mono-tabular text-[#F4F1EA]">{record.len} bytes</dd>
                    </div>
                    <div className="flex justify-between border-b border-[#1B202C] pb-1.5">
                      <dt className="text-[#8C94A8]">Original creator</dt>
                      <dd className="font-mono-tabular text-[#F4F1EA]">{shortAddr(record.minter)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#8C94A8]">Current owner</dt>
                      <dd className={`font-mono-tabular ${record.held ? 'text-[#2EE59D]' : 'text-[#F4F1EA]'}`}>
                        {shortAddr(record.owner)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <a
                  href={`https://doggy.market/inscription/${record.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F5B942]/45 bg-[#F5B942]/10 px-3 py-2 text-xs font-semibold text-[#F5B942] transition-colors hover:bg-[#F5B942]/20"
                >
                  <span>Verify live on Doggy Market</span>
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
