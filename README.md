# C172S Interactive Aircraft Laboratory

A browser-based 3D engineering laboratory for inspecting, operating, and analyzing a stationary **Cessna 172S Skyhawk SP (Garmin G1000 NAV III)** equipped with a **Textron Lycoming IO-360-L2A** powerplant inside an aviation hangar.

---

## Quick Start on Windows (Beginner Instructions)

1. Install **Node.js 22 LTS** from [https://nodejs.org](https://nodejs.org) (use the Windows x64 `.msi` installer with default options).
2. Double-click **`start.bat`** in this folder.
   - First run automatically installs local dependencies (`node_modules`) so the lab operates offline.
   - Your Chromium browser (Edge or Chrome) opens automatically to `http://localhost:3000`.
3. **Do not open `index.html` directly via `file://`** — modern ES modules and WebGL asset loading require the local HTTP server started by `start.bat` or `npm run dev`.

---

## Development & Production Modes

- **Development Mode:** `npm run dev` (local server on port `3000`, source files directly editable).
- **Production Offline Build:** `npm run build` compiles optimized, self-contained assets into `dist/`. Preview locally with `npm run preview`.
- **Automated Logic Tests:** `npx tsx --test src/systems/systems.test.ts` runs unit tests verifying engine kinematics, electrical breakers, fuel coupling, verified C172S Weight & Balance envelopes, weather, and airflow math.

---

## Optional External 3D Aircraft Model (.GLB)

The laboratory ships with a built-in **composite procedural Cessna 172S assembly** (clearly labeled as an engineering schematic airframe with full dimensional accuracy, hinged doors, removable cowling, animated IO-360-L2A pistons/crankshaft/valves, integral wing fuel tanks, and interactive G1000 cockpit).

If you would like to overlay a free external 3D exterior model without using Blender:

1. Visit **Sketchfab**: `https://sketchfab.com/search?features=downloadable&q=cessna+172&type=models`
2. Filter by **Downloadable** and **CC Attribution (CC BY)** (check the model page to confirm whether commercial use is permitted).
3. Download the **glTF / GLB** format package (`.glb` file).
4. Inside the application, open the **Settings** tab and click **Load External .GLB** to select your downloaded file. The loader automatically scales it to the verified **11.00 m** C172S wingspan and grounds it on the hangar floor.

*(Alternative open-source reference: FlightGear's GPLv2 `https://github.com/c172p-team/c172p` repository contains detailed `.ac` geometry, though it represents a 172P steam-gauge variant and requires converting `.ac` to `.glb`.)*

---

## Optional Windows x64 Electron Packaging

To package the production build as a standalone Windows x64 desktop executable:

1. Run `npm run build` to produce `dist/`.
2. Install Electron packaging tools locally on your Windows machine:
   ```bash
   npm install -D electron electron-builder
   ```
3. Run Electron locally to verify:
   ```bash
   npx electron electron/main.cjs
   ```
4. Build a Windows x64 installer with `electron-builder` pointing `"main": "electron/main.cjs"` and bundling `dist/**` + `electron/main.cjs`.

---

## Scientific Scope Notice

- **Fully Simulated:** Centralized `AircraftState` synchronization, verified C172S POH Normal/Utility Weight & Balance math, 28V DC bus/circuit-breaker isolation, fuel selector/burn coupling, and exact slider-crank 4-cylinder kinematics (`1-3-2-4` firing order, `1:1` propeller-crankshaft lock).
- **Educational Approximations:** 3D airflow particles, streamlines, velocity vectors, helical propeller slipstream, wingtip vortices, turbulence eddies, and qualitative surface pressure ($C_p$) use a real-time analytic superposition field for interactive learning and are **not** scientifically validated Navier-Stokes CFD. The Garmin G1000-style displays are an educational simulation and do not use proprietary Garmin software assets.
