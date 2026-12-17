import React from 'react';
import { Volume2, VolumeX, PlayCircle, Globe2, LayoutGrid } from 'lucide-react';
import { pad2 } from '../lib/blockEngine';

export default function TopTelemetryBar({
  hold,
  activeSection,
  onNavigate,
  audioEnabled,
  onToggleAudio,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#1F2430] bg-[#07080B]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('stream')}
          className="group flex items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-9 items-center justify-center rounded-md border border-[#F5B942]/50 bg-[#F5B942]/12 font-display text-[11px] font-bold text-[#F5B942]">
            11K
          </span>
          <span className="font-display text-xs font-bold tracking-tight text-[#F4F1EA] sm:text-sm">
            DOGINALS
          </span>
        </button>

        {/* Center Plain-English Live Hold Clock */}
        <div className="hidden items-center gap-2.5 rounded-full border border-[#1F2430] bg-[#0E1016] px-4 py-1.5 lg:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2EE59D] opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2EE59D]" />
          </span>
          <span className="text-[11px] text-[#949CB0]">Held since Feb 2023:</span>
          <span className="font-mono-tabular text-xs font-semibold text-[#F4F1EA]">
            {hold.years}y {hold.days}d {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
          </span>
        </div>

        {/* Simple 1-2-3 Chapter Navigation + Sound */}
        <div className="flex items-center gap-1.5">
          <nav className="flex items-center rounded-lg border border-[#1F2430] bg-[#0E1016] p-0.5">
            {[
              { id: 'stream', label: '1. The Night', icon: PlayCircle },
              { id: 'scroll', label: '2. The 3 Years', icon: Globe2 },
              { id: 'inspector', label: '3. Browse', icon: LayoutGrid },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                    active
                      ? 'bg-[#F5B942] text-[#07080B]'
                      : 'text-[#8C94A8] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute sound' : 'Turn on sound'}
            title={audioEnabled ? 'Mute sound' : 'Turn on subtle chimes'}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
              audioEnabled
                ? 'border-[#F5B942]/60 bg-[#F5B942]/15 text-[#F5B942]'
                : 'border-[#1F2430] bg-[#0E1016] text-[#8C94A8] hover:text-[#F4F1EA]'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
