import React, { useEffect, useMemo, useState } from 'react';
import GenesisCinema from './components/GenesisCinema';
import GoldenThreadScroll from './components/GoldenThreadScroll';
import VaultGallery from './components/VaultGallery';
import SpecimenModal from './components/SpecimenModal';
import { buildGenesisTimeline, computeHoldDuration } from './lib/blockEngine';
import { blockAudio } from './lib/audioEngine';

export default function App() {
  const timeline = useMemo(() => buildGenesisTimeline(), []);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [inspectedNum, setInspectedNum] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const hold = useMemo(() => computeHoldDuration(nowMs), [nowMs]);

  function scrollToId(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleToggleAudio() {
    setAudioEnabled((prev) => {
      const next = !prev;
      blockAudio.setEnabled(next);
      return next;
    });
  }

  return (
    <div className="cinema-grain min-h-screen bg-[#050608] text-[#F5F2EB]">
      <main>
        <GenesisCinema
          timeline={timeline}
          hold={hold}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onInspectInscription={(n) => setInspectedNum(n)}
          onScrollToThread={() => scrollToId('scroll')}
          onOpenVault={() => scrollToId('vault')}
        />

        <GoldenThreadScroll
          hold={hold}
          timeline={timeline}
          onInspectInscription={(n) => setInspectedNum(n)}
        />

        <VaultGallery
          nowMs={nowMs}
          timeline={timeline}
          onInspectInscription={(n) => setInspectedNum(n)}
        />
      </main>

      <footer className="border-t border-white/[0.06] bg-[#050608] py-8">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-2 px-5 font-mono-tabular text-[11px] text-[#636B7E] sm:flex-row sm:items-center sm:px-8">
          <span>GENESIS 11,000 · BLOCKS 4,609,723 → 4,610,872 · FEB 24–25, 2023</span>
          <span>LIVE ON-CHAIN PROVENANCE VIA DOGGY MARKET</span>
        </div>
      </footer>

      <SpecimenModal
        inscriptionNum={inspectedNum}
        nowMs={nowMs}
        onClose={() => setInspectedNum(null)}
        onSelectNumber={(n) => setInspectedNum(n)}
      />
    </div>
  );
}
