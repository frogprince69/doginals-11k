import React from 'react';
import { Volume2, VolumeX, Radio, Globe2, Grid } from 'lucide-react';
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
      <div className="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('stream')}
          className="group flex items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-9 items-center justify-center rounded-md border border-[#F5B942]/50 bg-[#F5B942]/12 font-display text-[11px] font-bold text-[#F5B942] transition-colors group-hover:bg-[#F5B942]/20">
            11K
          </span>
          <span className="font-display text-xs font-bold tracking-tight text-[#F4F1EA] sm:text-sm">
            DOGINALS
          </span>
          <span className="hidden font-mono-tabular text-[11px] text-[#7F879B] md:inline">
            #0–10,999
          </span>
        </button>

        {/* Center Live Hold Clock */}
        <div className="hidden items-center gap-3 rounded-full border border-[#1F2430] bg-[#0E1016] px-3.5 py-1 lg:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2EE59D] opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2EE59D]" />
          </span>
          <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#7F879B]">
            HOLD
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-[#F4F1EA]">
            {hold.years}Y {hold.days}D {pad2(hold.hours)}:{pad2(hold.minutes)}:{pad2(hold.seconds)}
          </span>
          <span className="h-3 w-px bg-[#1F2430]" />
          <span className="font-mono-tabular text-[11px] font-medium text-[#F5B942]">
            +{hold.estBlocksBuried.toLocaleString()} BLKS
          </span>
        </div>

        {/* Navigation + Audio */}
        <div className="flex items-center gap-1.5">
          <nav className="flex items-center rounded-lg border border-[#1F2430] bg-[#0E1016] p-0.5">
            {[
              { id: 'stream', label: 'STREAM', icon: Radio },
              { id: 'scroll', label: '3Y SCROLL', icon: Globe2 },
              { id: 'inspector', label: 'WALL', icon: Grid },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono-tabular text-[10px] font-semibold tracking-wider transition-all ${
                    active
                      ? 'bg-[#F5B942] text-[#07080B]'
                      : 'text-[#7F879B] hover:text-[#F4F1EA]'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute audio chimes' : 'Enable audio chimes'}
            title={audioEnabled ? 'Mute block chimes' : 'Enable block chimes'}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
              audioEnabled
                ? 'border-[#F5B942]/60 bg-[#F5B942]/15 text-[#F5B942]'
                : 'border-[#1F2430] bg-[#0E1016] text-[#7F879B] hover:text-[#F4F1EA]'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
