# FIRST 11K — Doginals Genesis Stream & 3-Year Hold

Interactive visual chronicle of the **first 11,000 Doginals (`#0`–`#10,999`)**, inscribed across **1,150 Dogecoin blocks** (`4,609,723` → `4,610,872`) in 20 hours and 23 minutes (`2023-02-24 07:45 UTC` → `2023-02-25 04:09 UTC`), paired with a real-time **3-Year Hold × World Geopolitics** visual scroll and live on-chain lookup.

## Features
- **Act I — Quasi-Realtime Block Stream (`1 blk/s` / `Flow` / `5x` / `25x`)**: Live hero pixel-art spotlight + 6-tile conveyor, live block-rate ECG heartbeat monitor, **110×100 (11,000-cell) interactive Canvas2D matrix**, optional generative Web Audio chimes, and a draggable 1,150-block seismic waveform scrubber.
- **Act II — 3-Year Hold × World Geopolitics Scroll**: Sticky interactive dot-matrix world geopolitics map with pulsing flashpoints, DOGE macro arc, unmoved Doginal `#0` sentinel tracker, and visual-first filmstrip, sparkline, shockbar, and hold-monument plates.
- **Act III — Live Inscription Wall & On-Chain Lookup**: Query any Doginal `#0`–`#10,999` live via the built-in `/api/inscription/[num]` serverless proxy (backed by Doggy Market API & CDN) alongside a filterable 9-column gallery of 65 harvested Sub-11K specimens.

## Run Locally
```bash
npm install
npm run dev
```

## Build & Deploy
```bash
npm run build
```
Deploys directly to Vercel with `api/inscription/[num].js` edge-cached (`s-maxage=86400`).
