# Ridgefront 3D

Open-world 3D browser game built with Three.js and hosted free on GitHub Pages.

**Live Game:** https://olipramod20-svg.github.io/ridgefront3d/

---

## 4-Part Realism & Physics Upgrade Status

| Part | Files Updated | Key Features | Status |
| :--- | :--- | :--- | :--- |
| **Part 1** | `js/world.js` | Bridge deck height fix (`RF.getSurfaceY`), 3 advanced bridges (Central Twin-Pylon, North Bay Long Cable-Stayed, South Arch), marked roads & crosswalks, 4,200 instanced 3D green grass tufts, animated traffic lights, electricity poles + wires, 4 tower types, tight exact colliders | Pushed (2026-12-27) |
| **Part 2** | `js/cities.js` | Upgraded Metro City & Harbor City + **New 3rd City: Crestview Bay**, varied-height skyscrapers (14m–62m), 4 named factories (`RIDGEFRONT STEEL`, `HARBOR CARGO WORKS`, `APEX MOTORS`, `SKYLINE TEXTILES`), 2 basketball courts, 2 football pitches, 3 city-side gardens, pier & lighthouse | Pushed (2026-12-27) |
| **Part 3** | `js/village.js`, `js/npcs.js` | 7 varied-height enterable Heritage Village houses (tight doorway/wall collision), stone well, market stalls, crop gardens, 14 articulated human NPCs, Web Audio SFX (`boom`/`thud`/`chime`) | Pushed (2026-12-27) |
| **Part 4** | `js/vehicles.js`, `js/main.js`, `README.md` | 4-wheel hill pitch & roll physics, bridge-safe vehicle & player snapping, zero-gap exact collision, **8–9 hit progressive damage + blast/explosion**, Fast Travel to Crestview Bay/Factories/Playgrounds, live on-screen `P1–P4` badge | Next up |

---

## How to Verify Live Build
1. Open https://olipramod20-svg.github.io/ridgefront3d/
2. Hard-refresh with **`Ctrl + Shift + R`**
3. Look at the live build badge in the corner (added in Part 4) or press **`F12` → Console** to confirm each Part loaded.