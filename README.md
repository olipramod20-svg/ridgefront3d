# Ridgefront 3D

Open-world 3D browser game built with Three.js and hosted free on GitHub Pages.

**Live Game:** https://olipramod20-svg.github.io/ridgefront3d/

## Latest Update: Realism v6 (Crash Fix + Polish — 3 Parts)

| Part | Files Updated | Key Features | Status |
| :--- | :--- | :--- | :--- |
| **Part 1 of 3** | `js/npcs.js`, `README.md` | Fixed `(hex \|\| '#c89b7b').replace is not a function` crash via `normalizeHex()` (supports numbers, strings, `0x...`, `rgb(...)`, `THREE.Color`), hardened realistic ~7.5-head human models, auto-saluting Army Base guards | Pushed ✅ |
| **Part 2 of 3** | `js/world.js`, `README.md` | Automated Airport gate barriers with `gateBeep` SFX, spinning ATC radar dish, glowing runway approach lights, Flower Garden fountain & arches | Next |
| **Part 3 of 3** | `js/vehicles.js`, `README.md` | `H` key horn with NPC reaction, AI turn-signal blinkers at intersections, plane touchdown dust puffs, dynamic F-22 afterburner glow | Planned |

## Prior Completed Updates
- **Realism v5 (P1–P3):** Walled Airport / Army Base (`278..474, 112..338`), 2 guarded gates + 2 connected roads, 3 distinct flyable planes (F-22 Stealth Fighter, Twin-Prop Cargo Airliner, SkyProp Recon), 2 MBT-90 War Tanks, sculpted vehicles, smart AI traffic with 2.2s accident pause & `(376, 0)` junction.
- **Android Touch v4:** Auto-switching mobile controls (`js/main.js`) with zero long-press Copy popup.