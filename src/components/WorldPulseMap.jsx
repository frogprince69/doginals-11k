import React from 'react';

/**
 * Minimalist equirectangular dot-matrix world map SVG with animated glowing flashpoint pins.
 * Simplified stylized continent silhouettes rendered cleanly on a dark gallery canvas.
 */
const CONTINENT_PATHS = [
  // North America
  'M 42,46 L 64,34 L 96,36 L 116,44 L 110,64 L 94,76 L 86,92 L 74,88 L 66,76 L 52,66 Z',
  // Greenland
  'M 124,22 L 146,20 L 144,36 L 128,36 Z',
  // South America
  'M 94,102 L 112,102 L 126,120 L 118,144 L 106,164 L 98,162 L 96,136 L 88,118 Z',
  // Europe
  'M 164,38 L 196,32 L 214,42 L 204,58 L 182,62 L 166,56 Z',
  // Africa
  'M 164,68 L 198,66 L 216,84 L 210,118 L 196,144 L 182,142 L 172,110 L 158,92 Z',
  // Eurasia / Asia
  'M 212,32 L 278,30 L 316,44 L 312,68 L 288,82 L 266,94 L 246,84 L 224,74 L 208,60 Z',
  // Japan / Islands
  'M 316,58 L 324,54 L 326,66 L 318,70 Z',
  // SE Asia / Indonesia
  'M 276,98 L 304,102 L 300,110 L 274,106 Z',
  // Australia
  'M 288,122 L 322,120 L 328,142 L 304,148 L 286,138 Z',
];

function project([lat, lon]) {
  const x = ((lon + 180) / 360) * 360;
  const y = ((90 - lat) / 180) * 180;
  return [x, y];
}

export default function WorldPulseMap({ activeEvent, allEvents }) {
  const [px, py] = project(activeEvent.coords || [37.7, -122.4]);
  const secondary = activeEvent.secondaryCoords ? project(activeEvent.secondaryCoords) : null;
  const pinColor =
    activeEvent.track === 'geopolitics'
      ? '#FF4D4F'
      : activeEvent.track === 'milestone'
        ? '#2EE59D'
        : '#F5B942';

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#1B202C] bg-[#080A0F] p-2.5">
      <div className="mb-1 flex items-center justify-between px-1 font-mono-tabular text-[10px]">
        <span className="text-[#7F879B]">{activeEvent.region}</span>
        <span style={{ color: pinColor }} className="font-semibold">
          {activeEvent.pinLabel}
        </span>
      </div>

      <svg viewBox="0 14 360 156" className="block w-full">
        <defs>
          <pattern id="mapDots" width="5" height="5" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="0.7" fill="#2A3244" />
          </pattern>
        </defs>

        {/* Equator & subtle latitude lines */}
        <line x1="0" y1="90" x2="360" y2="90" stroke="#141824" strokeDasharray="2 4" strokeWidth="0.8" />
        <line x1="180" y1="14" x2="180" y2="170" stroke="#141824" strokeDasharray="2 4" strokeWidth="0.8" />

        {/* Stylized dotted continents */}
        {CONTINENT_PATHS.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="url(#mapDots)"
            stroke="#22293A"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
        ))}

        {/* Historical trace pins (muted) */}
        {allEvents.map((ev) => {
          if (!ev.coords || ev.id === activeEvent.id) return null;
          const [ex, ey] = project(ev.coords);
          const isPast = ev.day <= activeEvent.day;
          return (
            <circle
              key={ev.id}
              cx={ex}
              cy={ey}
              r={isPast ? 1.8 : 1.2}
              fill={
                !isPast
                  ? '#262C3B'
                  : ev.track === 'geopolitics'
                    ? 'rgba(255,77,79,0.55)'
                    : 'rgba(245,185,66,0.55)'
              }
            />
          );
        })}

        {/* Optional geopolitical arc between two cities */}
        {secondary && (
          <>
            <path
              d={`M ${px} ${py} Q ${(px + secondary[0]) / 2} ${Math.min(py, secondary[1]) - 22} ${secondary[0]} ${secondary[1]}`}
              fill="none"
              stroke={pinColor}
              strokeWidth="1.2"
              strokeDasharray="3 3"
              strokeOpacity="0.75"
            />
            <circle cx={secondary[0]} cy={secondary[1]} r="2.6" fill={pinColor} fillOpacity="0.8" />
          </>
        )}

        {/* Active Beacon */}
        <circle cx={px} cy={py} r="4" fill="none" stroke={pinColor} strokeWidth="1.4" className="radar-ping" />
        <circle cx={px} cy={py} r="6.5" fill={pinColor} fillOpacity="0.2" />
        <circle cx={px} cy={py} r="3.2" fill="#FFF8DE" stroke={pinColor} strokeWidth="1.6" />
      </svg>
    </div>
  );
}
