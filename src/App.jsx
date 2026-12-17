import React, { useEffect, useMemo, useState } from 'react';
import TopTelemetryBar from './components/TopTelemetryBar';
import GenesisStreamStage from './components/GenesisStreamStage';
import HoldGeopoliticsScroll from './components/HoldGeopoliticsScroll';
import AtlasAndCertificate from './components/AtlasAndCertificate';
import SpecimenModal from './components/SpecimenModal';
import { buildGenesisTimeline, computeHoldDuration } from './lib/blockEngine';
import { blockAudio } from './lib/audioEngine';

export default function App() {
  const timeline = useMemo(() => buildGenesisTimeline(), []);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeSection, setActiveSection] = useState('stream');
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [inspectedNum, setInspectedNum] = useState(null);

  // Live 1-second horological heartbeat for the 3-Year Hold Chronometer
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Track which major act is currently anchored near the top of the viewport
  useEffect(() => {
    const ids = ['stream', 'scroll', 'inspector'];
    function onScroll() {
      const probe = 140;
      let current = 'stream';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= probe) {
          current = id;
        }
      }
      setActiveSection(current);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const hold = useMemo(() => computeHoldDuration(nowMs), [nowMs]);

  function handleNavigate(sectionId) {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveSection(sectionId);
  }

  function handleToggleAudio() {
    setAudioEnabled((prev) => {
      const next = !prev;
      blockAudio.setEnabled(next);
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[#07080B] text-[#F4F1EA]">
      <TopTelemetryBar
        hold={hold}
        activeSection={activeSection}
        onNavigate={handleNavigate}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
      />

      <main>
        <GenesisStreamStage
          timeline={timeline}
          onInspectInscription={(n) => setInspectedNum(n)}
          onJumpToScroll={() => handleNavigate('scroll')}
        />

        <HoldGeopoliticsScroll
          hold={hold}
          timeline={timeline}
          onInspectInscription={(n) => setInspectedNum(n)}
        />

        <AtlasAndCertificate
          nowMs={nowMs}
          timeline={timeline}
          onInspectInscription={(n) => setInspectedNum(n)}
        />
      </main>

      <footer className="border-t border-[#1F2430] bg-[#06070A] py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 px-4 text-xs text-[#6B7387] sm:flex-row sm:items-center sm:px-6">
          <span>The First 11,000 Doginals · Saved on Dogecoin Feb 24–25, 2023</span>
          <span>Live artwork & ownership verified via Doggy Market</span>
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
