import * as THREE from 'three';

/**
 * 100% Procedural High-Definition PBR Texture Suite (zero external URL fetches / zero 404s).
 * 2048x2048 aircraft aluminum sheet-metal skins (fuselage & wings) with staggered flush rivets,
 * overlapping lap seams, inspection hatches, Dzus fasteners, wingwalk grit, subtle slipstream
 * patina, architectural poured concrete hangar floor, brushed alloy, tire treads, and steel siding.
 */
export interface ProceduralTextureSet {
  hangarFloorMap: THREE.CanvasTexture;
  hangarFloorBump: THREE.CanvasTexture;
  hangarFloorRoughness: THREE.CanvasTexture;
  hangarWallBump: THREE.CanvasTexture;
  fuselageAlbedo: THREE.CanvasTexture;
  fuselageBump: THREE.CanvasTexture;
  fuselageRoughness: THREE.CanvasTexture;
  wingAlbedo: THREE.CanvasTexture;
  wingBump: THREE.CanvasTexture;
  wingRoughness: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleGlowMap: THREE.CanvasTexture;
  leatherAlbedo: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  panelCoatAlbedo: THREE.CanvasTexture;
  panelCoatBump: THREE.CanvasTexture;
  carpetAlbedo: THREE.CanvasTexture;
  carpetBump: THREE.CanvasTexture;
  audioPanelMap: THREE.CanvasTexture;
  standbyAsiMap: THREE.CanvasTexture;
  standbyAiMap: THREE.CanvasTexture;
  standbyAltMap: THREE.CanvasTexture;
  compassCardMap: THREE.CanvasTexture;
  registrationDecalMap: THREE.CanvasTexture;
  placardMasterMap: THREE.CanvasTexture;
  placardMagMap: THREE.CanvasTexture;
  placardFlapMap: THREE.CanvasTexture;
  placardShutoffMap: THREE.CanvasTexture;
  placardFuelSelMap: THREE.CanvasTexture;
  transponderMap: THREE.CanvasTexture;
  airfieldTurfMap: THREE.CanvasTexture;
  airfieldTurfBump: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const textures: THREE.Texture[] = [];

  // =========================================================================
  // 1. REALISTIC RAW POURED ARCHITECTURAL CONCRETE HANGAR FLOOR
  // =========================================================================
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 1024;
  floorCanvas.height = 1024;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#4a4a4d';
  fctx.fillRect(0, 0, 1024, 1024);

  for (let sy = 0; sy < 4; sy++) {
    for (let sx = 0; sx < 4; sx++) {
      const delta = ((sx * 13 + sy * 29) % 11) - 5;
      fctx.fillStyle = `rgb(${74 + delta}, ${74 + delta}, ${77 + delta})`;
      fctx.fillRect(sx * 256, sy * 256, 256, 256);
    }
  }

  for (let i = 0; i < 88; i++) {
    const cx = (i * 239 + 67) % 1024;
    const cy = (i * 389 + 41) % 1024;
    const rad = 75 + (i % 6) * 44;
    const g = fctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    const tone =
      i % 3 === 0
        ? 'rgba(130, 130, 132, 0.08)'
        : i % 3 === 1
          ? 'rgba(30, 30, 32, 0.10)'
          : 'rgba(96, 90, 82, 0.06)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = g;
    fctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  fctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  fctx.lineWidth = 4;
  for (let i = 0; i < 32; i++) {
    const cx = (i * 191 + 90) % 1024;
    const cy = (i * 313 + 70) % 1024;
    const r = 45 + (i % 5) * 24;
    fctx.beginPath();
    fctx.arc(cx, cy, r, (i % 6) * 0.7, (i % 6) * 0.7 + 1.9);
    fctx.stroke();
  }

  for (let i = 0; i < 28000; i++) {
    const x = (i * 197.37) % 1024;
    const y = (i * 431.73) % 1024;
    const v = 48 + ((i * 31) % 52);
    fctx.fillStyle = `rgb(${v + 1}, ${v}, ${v})`;
    fctx.fillRect(x, y, i % 5 === 0 ? 2 : 1.5, i % 5 === 0 ? 2 : 1.5);
  }

  for (let i = 0; i < 16; i++) {
    const sx = (i * 157 + 40) % 1024;
    const sy = (i * 223 + 30) % 1024;
    fctx.strokeStyle = 'rgba(22, 22, 24, 0.09)';
    fctx.lineWidth = 6 + (i % 4) * 3;
    fctx.beginPath();
    fctx.moveTo(sx, sy);
    fctx.lineTo(sx + (i % 2 === 0 ? 1 : -1) * 45, sy + 95);
    fctx.stroke();
  }

  fctx.strokeStyle = 'rgba(20, 20, 22, 0.76)';
  fctx.lineWidth = 2.5;
  for (let p = 0; p <= 1024; p += 256) {
    fctx.beginPath();
    fctx.moveTo(p, 0);
    fctx.lineTo(p, 1024);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, p);
    fctx.lineTo(1024, p);
    fctx.stroke();
  }

  const hangarFloorMap = new THREE.CanvasTexture(floorCanvas);
  hangarFloorMap.colorSpace = THREE.SRGBColorSpace;
  hangarFloorMap.wrapS = THREE.RepeatWrapping;
  hangarFloorMap.wrapT = THREE.RepeatWrapping;
  hangarFloorMap.repeat.set(4.5, 4.5);
  hangarFloorMap.anisotropy = maxAnisotropy;
  textures.push(hangarFloorMap);

  const floorRoughCanvas = document.createElement('canvas');
  floorRoughCanvas.width = 512;
  floorRoughCanvas.height = 512;
  const frctx = floorRoughCanvas.getContext('2d')!;
  frctx.fillStyle = '#bcbcbc';
  frctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 80; i++) {
    const cx = (i * 173 + 29) % 512;
    const cy = (i * 271 + 53) % 512;
    const r = 28 + (i % 5) * 26;
    const grad = frctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    const val = i % 2 === 0 ? 'rgba(232,232,232,0.34)' : 'rgba(138,138,138,0.34)';
    grad.addColorStop(0, val);
    grad.addColorStop(1, 'rgba(188,188,188,0)');
    frctx.fillStyle = grad;
    frctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 7000; i++) {
    const x = (i * 149.1) % 512;
    const y = (i * 293.7) % 512;
    const v = 165 + ((i * 23) % 60);
    frctx.fillStyle = `rgb(${v},${v},${v})`;
    frctx.fillRect(x, y, 2, 2);
  }
  frctx.strokeStyle = '#efefef';
  frctx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    frctx.beginPath();
    frctx.moveTo(p, 0);
    frctx.lineTo(p, 512);
    frctx.stroke();
    frctx.beginPath();
    frctx.moveTo(0, p);
    frctx.lineTo(512, p);
    frctx.stroke();
  }
  const hangarFloorRoughness = new THREE.CanvasTexture(floorRoughCanvas);
  hangarFloorRoughness.wrapS = THREE.RepeatWrapping;
  hangarFloorRoughness.wrapT = THREE.RepeatWrapping;
  hangarFloorRoughness.repeat.set(4.5, 4.5);
  textures.push(hangarFloorRoughness);

  const floorBumpCanvas = document.createElement('canvas');
  floorBumpCanvas.width = 512;
  floorBumpCanvas.height = 512;
  const fbctx = floorBumpCanvas.getContext('2d')!;
  fbctx.fillStyle = '#808080';
  fbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    const x = (i * 131.7) % 512;
    const y = (i * 277.3) % 512;
    const g = 104 + ((i * 19) % 48);
    fbctx.fillStyle = `rgb(${g},${g},${g})`;
    fbctx.fillRect(x, y, 2, 2);
  }
  fbctx.strokeStyle = '#242424';
  fbctx.lineWidth = 2.5;
  for (let p = 0; p <= 512; p += 128) {
    fbctx.beginPath();
    fbctx.moveTo(p, 0);
    fbctx.lineTo(p, 512);
    fbctx.stroke();
    fbctx.beginPath();
    fbctx.moveTo(0, p);
    fbctx.lineTo(512, p);
    fbctx.stroke();
  }
  const hangarFloorBump = new THREE.CanvasTexture(floorBumpCanvas);
  hangarFloorBump.wrapS = THREE.RepeatWrapping;
  hangarFloorBump.wrapT = THREE.RepeatWrapping;
  hangarFloorBump.repeat.set(4.5, 4.5);
  textures.push(hangarFloorBump);

  // =========================================================================
  // 2. CORRUGATED ARCHITECTURAL STEEL HANGAR WALL BUMP
  // =========================================================================
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wctx = wallCanvas.getContext('2d')!;
  for (let x = 0; x < 512; x++) {
    const wave = Math.sin((x / 512) * Math.PI * 2 * 32);
    const v = Math.round(128 + wave * 64);
    wctx.fillStyle = `rgb(${v},${v},${v})`;
    wctx.fillRect(x, 0, 1, 512);
  }
  const hangarWallBump = new THREE.CanvasTexture(wallCanvas);
  hangarWallBump.wrapS = THREE.RepeatWrapping;
  hangarWallBump.wrapT = THREE.RepeatWrapping;
  hangarWallBump.repeat.set(10, 3);
  textures.push(hangarWallBump);

  // =========================================================================
  // 3. HIGH-DEFINITION 2048x2048 AIRCRAFT FUSELAGE PBR SUITE
  //    (Aluminum sheet panels, lap-joint AO, staggered flush rivets,
  //     inspection access plates, Dzus fasteners, slipstream weathering)
  // =========================================================================
  const fSize = 2048;
  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = fSize;
  skinCanvas.height = fSize;
  const sctx = skinCanvas.getContext('2d')!;
  sctx.fillStyle = '#f3f4f6';
  sctx.fillRect(0, 0, fSize, fSize);

  // Asymmetric aerospace aluminum skin sheet grid (circumferential x longitudinal stations)
  const colBreaks = [0, 320, 680, 1024, 1368, 1728, 2048];
  const rowBreaks = [0, 256, 560, 896, 1216, 1536, 1792, 2048];

  for (let r = 0; r < rowBreaks.length - 1; r++) {
    for (let c = 0; c < colBreaks.length - 1; c++) {
      const x0 = colBreaks[c];
      const y0 = rowBreaks[r];
      const w = colBreaks[c + 1] - x0;
      const h = rowBreaks[r + 1] - y0;
      // Subtle per-sheet alloy/paint batch tonal variation
      const shade = 240 + ((r * 13 + c * 17) % 8);
      sctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 2})`;
      sctx.fillRect(x0, y0, w, h);

      // Subtle directional brushed sheen & lap-joint ambient occlusion along trailing seam
      const aoGrad = sctx.createLinearGradient(x0, y0, x0, y0 + 22);
      aoGrad.addColorStop(0, 'rgba(65, 72, 82, 0.11)');
      aoGrad.addColorStop(1, 'rgba(65, 72, 82, 0.0)');
      sctx.fillStyle = aoGrad;
      sctx.fillRect(x0, y0, w, 22);
    }
  }

  // Fine metallic polyurethane micro-flake & subtle brushed grain
  for (let i = 0; i < 36000; i++) {
    const x = (i * 317.3) % fSize;
    const y = (i * 751.9) % fSize;
    const v = 228 + ((i * 29) % 24);
    sctx.fillStyle = `rgba(${v},${v},${v + 2},0.34)`;
    sctx.fillRect(x, y, 2, 1);
  }

  // Subtle aerodynamic slipstream oil/dust streaks flowing aft from panel joints
  for (let i = 0; i < 28; i++) {
    const sx = (i * 271 + 90) % fSize;
    const sy = rowBreaks[(i % (rowBreaks.length - 2)) + 1];
    const len = 55 + (i % 4) * 35;
    const g = sctx.createLinearGradient(sx, sy, sx, sy + len);
    g.addColorStop(0, 'rgba(92, 86, 78, 0.10)');
    g.addColorStop(1, 'rgba(92, 86, 78, 0.0)');
    sctx.fillStyle = g;
    sctx.fillRect(sx - 5, sy, 10, len);
  }

  // Crisp overlapping aluminum sheet seams
  sctx.strokeStyle = 'rgba(54, 60, 70, 0.34)';
  sctx.lineWidth = 2.0;
  for (const x of colBreaks) {
    sctx.beginPath();
    sctx.moveTo(x, 0);
    sctx.lineTo(x, fSize);
    sctx.stroke();
  }
  for (const y of rowBreaks) {
    sctx.beginPath();
    sctx.moveTo(0, y);
    sctx.lineTo(fSize, y);
    sctx.stroke();
  }

  // Precision double-staggered flush rivet lines along every panel boundary & internal stringer
  for (const x of colBreaks) {
    for (let y = 12; y < fSize; y += 22) {
      sctx.fillStyle = 'rgba(72, 78, 88, 0.34)';
      sctx.beginPath();
      sctx.arc(x + 9, y, 1.8, 0, Math.PI * 2);
      sctx.arc(x - 9, y + 11, 1.8, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      sctx.beginPath();
      sctx.arc(x + 8.3, y - 0.7, 0.9, 0, Math.PI * 2);
      sctx.arc(x - 9.7, y + 10.3, 0.9, 0, Math.PI * 2);
      sctx.fill();
    }
  }
  for (const y of rowBreaks) {
    for (let x = 14; x < fSize; x += 24) {
      sctx.fillStyle = 'rgba(72, 78, 88, 0.32)';
      sctx.beginPath();
      sctx.arc(x, y + 9, 1.8, 0, Math.PI * 2);
      sctx.arc(x + 12, y - 9, 1.8, 0, Math.PI * 2);
      sctx.fill();
    }
  }

  // Circular & oval aerospace inspection access plates + radial fasteners
  const hatches: [number, number, number][] = [
    [480, 410, 34],
    [1190, 725, 38],
    [1540, 1055, 32],
    [840, 1370, 36],
    [1860, 1660, 30],
    [180, 1060, 34],
  ];
  for (const [hx, hy, hr] of hatches) {
    sctx.fillStyle = 'rgba(224, 227, 232, 0.72)';
    sctx.beginPath();
    sctx.arc(hx, hy, hr, 0, Math.PI * 2);
    sctx.fill();
    sctx.strokeStyle = 'rgba(48, 54, 62, 0.48)';
    sctx.lineWidth = 2.0;
    sctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      sctx.fillStyle = 'rgba(58, 64, 72, 0.55)';
      sctx.beginPath();
      sctx.arc(hx + Math.cos(a) * (hr - 6), hy + Math.sin(a) * (hr - 6), 2.1, 0, Math.PI * 2);
      sctx.fill();
    }
  }

  // Subtle technical aviation micro-stencils
  sctx.font = '600 13px monospace';
  sctx.fillStyle = 'rgba(48, 52, 60, 0.42)';
  sctx.fillText('STATIC PORT', 442, 464);
  sctx.fillText('INSPECT 100 HR', 1142, 780);
  sctx.fillText('JACK POINT', 804, 1422);

  const fuselageAlbedo = new THREE.CanvasTexture(skinCanvas);
  fuselageAlbedo.colorSpace = THREE.SRGBColorSpace;
  fuselageAlbedo.wrapS = THREE.RepeatWrapping;
  fuselageAlbedo.wrapT = THREE.RepeatWrapping;
  fuselageAlbedo.anisotropy = maxAnisotropy;
  textures.push(fuselageAlbedo);

  // HD 2048x2048 Fuselage Bump Map (recessed seams, dimpled rivets, inspection plates & micro-oil-canning)
  const rivetCanvas = document.createElement('canvas');
  rivetCanvas.width = fSize;
  rivetCanvas.height = fSize;
  const rctx = rivetCanvas.getContext('2d')!;
  rctx.fillStyle = '#808080';
  rctx.fillRect(0, 0, fSize, fSize);

  // Subtle sheet-metal oil-canning undulation between stringers
  for (let r = 0; r < rowBreaks.length - 1; r++) {
    for (let c = 0; c < colBreaks.length - 1; c++) {
      const x0 = colBreaks[c];
      const y0 = rowBreaks[r];
      const w = colBreaks[c + 1] - x0;
      const h = rowBreaks[r + 1] - y0;
      const g = rctx.createRadialGradient(x0 + w * 0.5, y0 + h * 0.5, 10, x0 + w * 0.5, y0 + h * 0.5, Math.max(w, h) * 0.65);
      g.addColorStop(0, 'rgba(136, 136, 136, 0.35)');
      g.addColorStop(1, 'rgba(122, 122, 122, 0.35)');
      rctx.fillStyle = g;
      rctx.fillRect(x0, y0, w, h);
    }
  }

  // Deep recessed sheet-metal seams + slight lap-edge bevel
  rctx.strokeStyle = '#383838';
  rctx.lineWidth = 3.0;
  for (const x of colBreaks) {
    rctx.beginPath();
    rctx.moveTo(x, 0);
    rctx.lineTo(x, fSize);
    rctx.stroke();
  }
  for (const y of rowBreaks) {
    rctx.beginPath();
    rctx.moveTo(0, y);
    rctx.lineTo(fSize, y);
    rctx.stroke();
  }

  // Staggered dimpled flush rivets with highlight rim
  for (const x of colBreaks) {
    for (let y = 12; y < fSize; y += 22) {
      rctx.fillStyle = '#505050';
      rctx.beginPath();
      rctx.arc(x + 9, y, 2.4, 0, Math.PI * 2);
      rctx.arc(x - 9, y + 11, 2.4, 0, Math.PI * 2);
      rctx.fill();
      rctx.fillStyle = '#a8a8a8';
      rctx.beginPath();
      rctx.arc(x + 9.8, y - 0.7, 1.2, 0, Math.PI * 2);
      rctx.arc(x - 8.2, y + 10.3, 1.2, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  for (const y of rowBreaks) {
    for (let x = 14; x < fSize; x += 24) {
      rctx.fillStyle = '#505050';
      rctx.beginPath();
      rctx.arc(x, y + 9, 2.4, 0, Math.PI * 2);
      rctx.arc(x + 12, y - 9, 2.4, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  for (const [hx, hy, hr] of hatches) {
    rctx.strokeStyle = '#303030';
    rctx.lineWidth = 3.0;
    rctx.beginPath();
    rctx.arc(hx, hy, hr, 0, Math.PI * 2);
    rctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      rctx.fillStyle = '#444444';
      rctx.beginPath();
      rctx.arc(hx + Math.cos(a) * (hr - 6), hy + Math.sin(a) * (hr - 6), 2.8, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  const fuselageBump = new THREE.CanvasTexture(rivetCanvas);
  fuselageBump.wrapS = THREE.RepeatWrapping;
  fuselageBump.wrapT = THREE.RepeatWrapping;
  fuselageBump.anisotropy = maxAnisotropy;
  textures.push(fuselageBump);

  // HD 1024x1024 Fuselage Roughness Map (glossy polyurethane enamel + satin seams/wear)
  const fRoughCanvas = document.createElement('canvas');
  fRoughCanvas.width = 1024;
  fRoughCanvas.height = 1024;
  const frgctx = fRoughCanvas.getContext('2d')!;
  frgctx.fillStyle = '#323232'; // ~0.20 glossy clearcoat enamel
  frgctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 45; i++) {
    const cx = (i * 193 + 40) % 1024;
    const cy = (i * 317 + 70) % 1024;
    const rad = 45 + (i % 5) * 32;
    const g = frgctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(72,72,72,0.22)' : 'rgba(38,38,38,0.22)');
    g.addColorStop(1, 'rgba(50,50,50,0)');
    frgctx.fillStyle = g;
    frgctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  frgctx.strokeStyle = '#989898';
  frgctx.lineWidth = 2.5;
  for (const x of colBreaks) {
    frgctx.beginPath();
    frgctx.moveTo(x * 0.5, 0);
    frgctx.lineTo(x * 0.5, 1024);
    frgctx.stroke();
  }
  for (const y of rowBreaks) {
    frgctx.beginPath();
    frgctx.moveTo(0, y * 0.5);
    frgctx.lineTo(1024, y * 0.5);
    frgctx.stroke();
  }
  const fuselageRoughness = new THREE.CanvasTexture(fRoughCanvas);
  fuselageRoughness.wrapS = THREE.RepeatWrapping;
  fuselageRoughness.wrapT = THREE.RepeatWrapping;
  fuselageRoughness.anisotropy = maxAnisotropy;
  textures.push(fuselageRoughness);

  // =========================================================================
  // 4. HIGH-DEFINITION 2048x1024 NACA 2412 WING PBR SUITE (Albedo + Bump + Roughness)
  // =========================================================================
  const wW = 2048;
  const wH = 1024;
  const wingAlbCanvas = document.createElement('canvas');
  wingAlbCanvas.width = wW;
  wingAlbCanvas.height = wH;
  const wactx = wingAlbCanvas.getContext('2d')!;
  wactx.fillStyle = '#f2f4f7';
  wactx.fillRect(0, 0, wW, wH);

  // Spanwise sheet panels along wing ribs (16 stations)
  for (let i = 0; i < 16; i++) {
    const shade = 238 + ((i * 7) % 8);
    wactx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 3})`;
    wactx.fillRect(i * 128, 0, 128, wH);
  }

  // Spanwise fuel bay & spar skin panel seams + staggered wing-rib rivets
  wactx.strokeStyle = 'rgba(56, 62, 72, 0.30)';
  wactx.lineWidth = 1.8;
  for (let x = 0; x <= wW; x += 128) {
    wactx.beginPath();
    wactx.moveTo(x, 0);
    wactx.lineTo(x, wH);
    wactx.stroke();
    wactx.fillStyle = 'rgba(72, 78, 88, 0.32)';
    for (let y = 12; y < wH; y += 20) {
      wactx.beginPath();
      wactx.arc(x + 8, y, 1.6, 0, Math.PI * 2);
      wactx.fill();
    }
  }
  for (const y of [220, 480, 740]) {
    wactx.beginPath();
    wactx.moveTo(0, y);
    wactx.lineTo(wW, y);
    wactx.stroke();
    wactx.fillStyle = 'rgba(72, 78, 88, 0.30)';
    for (let x = 10; x < wW; x += 22) {
      wactx.beginPath();
      wactx.arc(x, y + 7, 1.5, 0, Math.PI * 2);
      wactx.arc(x + 11, y - 7, 1.5, 0, Math.PI * 2);
      wactx.fill();
    }
  }

  // Flush circular fuel-tank bay & aileron bellcrank inspection plates
  for (const [hx, hy, hr] of [
    [320, 290, 28],
    [576, 290, 24],
    [1088, 340, 22],
    [1472, 340, 22],
  ]) {
    wactx.fillStyle = 'rgba(220, 224, 230, 0.72)';
    wactx.beginPath();
    wactx.arc(hx, hy, hr, 0, Math.PI * 2);
    wactx.fill();
    wactx.strokeStyle = 'rgba(50, 56, 66, 0.45)';
    wactx.lineWidth = 2;
    wactx.stroke();
  }

  // Subtle chordwise airflow weathering & leading-edge micro-patina
  const leGrad = wactx.createLinearGradient(0, 0, 0, 120);
  leGrad.addColorStop(0, 'rgba(195, 198, 205, 0.20)');
  leGrad.addColorStop(1, 'rgba(242, 244, 247, 0.0)');
  wactx.fillStyle = leGrad;
  wactx.fillRect(0, 0, wW, 120);

  // Subtle "NO STEP" flap-zone technical warning stencil
  wactx.font = '700 16px monospace';
  wactx.fillStyle = 'rgba(175, 42, 36, 0.56)';
  wactx.fillText('NO STEP', 290, 445);
  wactx.fillText('100LL AVGAS ONLY', 260, 248);

  const wingAlbedo = new THREE.CanvasTexture(wingAlbCanvas);
  wingAlbedo.colorSpace = THREE.SRGBColorSpace;
  wingAlbedo.wrapS = THREE.RepeatWrapping;
  wingAlbedo.wrapT = THREE.RepeatWrapping;
  wingAlbedo.anisotropy = maxAnisotropy;
  textures.push(wingAlbedo);

  // HD 2048x1024 Wing Bump Map
  const wingBumpCanvas = document.createElement('canvas');
  wingBumpCanvas.width = wW;
  wingBumpCanvas.height = wH;
  const wbctx = wingBumpCanvas.getContext('2d')!;
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, wW, wH);
  wbctx.strokeStyle = '#3c3c3c';
  wbctx.lineWidth = 2.5;
  for (let x = 0; x <= wW; x += 128) {
    wbctx.beginPath();
    wbctx.moveTo(x, 0);
    wbctx.lineTo(x, wH);
    wbctx.stroke();
    for (let y = 12; y < wH; y += 20) {
      wbctx.fillStyle = '#525252';
      wbctx.beginPath();
      wbctx.arc(x + 8, y, 2.2, 0, Math.PI * 2);
      wbctx.fill();
      wbctx.fillStyle = '#a8a8a8';
      wbctx.beginPath();
      wbctx.arc(x + 8.8, y - 0.6, 1.0, 0, Math.PI * 2);
      wbctx.fill();
    }
  }
  for (const y of [220, 480, 740]) {
    wbctx.beginPath();
    wbctx.moveTo(0, y);
    wbctx.lineTo(wW, y);
    wbctx.stroke();
    for (let x = 10; x < wW; x += 22) {
      wbctx.fillStyle = '#505050';
      wbctx.beginPath();
      wbctx.arc(x, y + 7, 2.0, 0, Math.PI * 2);
      wbctx.arc(x + 11, y - 7, 2.0, 0, Math.PI * 2);
      wbctx.fill();
    }
  }
  const wingBump = new THREE.CanvasTexture(wingBumpCanvas);
  wingBump.wrapS = THREE.RepeatWrapping;
  wingBump.wrapT = THREE.RepeatWrapping;
  wingBump.anisotropy = maxAnisotropy;
  textures.push(wingBump);

  // HD 1024x512 Wing Roughness Map
  const wingRoughCanvas = document.createElement('canvas');
  wingRoughCanvas.width = 1024;
  wingRoughCanvas.height = 512;
  const wrctx = wingRoughCanvas.getContext('2d')!;
  wrctx.fillStyle = '#343434';
  wrctx.fillRect(0, 0, 1024, 512);
  wrctx.strokeStyle = '#929292';
  wrctx.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 64) {
    wrctx.beginPath();
    wrctx.moveTo(x, 0);
    wrctx.lineTo(x, 512);
    wrctx.stroke();
  }
  for (const y of [110, 240, 370]) {
    wrctx.beginPath();
    wrctx.moveTo(0, y);
    wrctx.lineTo(1024, y);
    wrctx.stroke();
  }
  const wingRoughness = new THREE.CanvasTexture(wingRoughCanvas);
  wingRoughness.wrapS = THREE.RepeatWrapping;
  wingRoughness.wrapT = THREE.RepeatWrapping;
  wingRoughness.anisotropy = maxAnisotropy;
  textures.push(wingRoughness);

  // =========================================================================
  // 5. BRUSHED MACHINED ALUMINUM, TIRE TREAD, CONTACT SHADOW & PARTICLE MAPS
  // =========================================================================
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 512;
  metalCanvas.height = 512;
  const mctx = metalCanvas.getContext('2d')!;
  mctx.fillStyle = '#808080';
  mctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 1) {
    const shade = 110 + ((y * 37 + (y % 5) * 13) % 36);
    mctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    mctx.fillRect(0, y, 512, 1);
  }
  const brushedMetalBump = new THREE.CanvasTexture(metalCanvas);
  brushedMetalBump.wrapS = THREE.RepeatWrapping;
  brushedMetalBump.wrapT = THREE.RepeatWrapping;
  textures.push(brushedMetalBump);

  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 256;
  tireCanvas.height = 256;
  const tctx = tireCanvas.getContext('2d')!;
  tctx.fillStyle = '#808080';
  tctx.fillRect(0, 0, 256, 256);
  tctx.fillStyle = '#383838';
  for (const y of [72, 108, 144, 180]) {
    tctx.fillRect(0, y, 256, 8);
  }
  const tireBump = new THREE.CanvasTexture(tireCanvas);
  tireBump.wrapS = THREE.RepeatWrapping;
  tireBump.wrapT = THREE.RepeatWrapping;
  tireBump.repeat.set(6, 1);
  textures.push(tireBump);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 512;
  shadowCanvas.height = 512;
  const shctx = shadowCanvas.getContext('2d')!;
  const grad = shctx.createRadialGradient(256, 256, 16, 256, 256, 244);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.84)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.44)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 512, 512);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  textures.push(contactShadowMap);

  const partCanvas = document.createElement('canvas');
  partCanvas.width = 64;
  partCanvas.height = 64;
  const pctx = partCanvas.getContext('2d')!;
  const pGrad = pctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  pGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.72)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  pctx.fillStyle = pGrad;
  pctx.fillRect(0, 0, 64, 64);
  const particleGlowMap = new THREE.CanvasTexture(partCanvas);
  particleGlowMap.colorSpace = THREE.SRGBColorSpace;
  textures.push(particleGlowMap);

  // =========================================================================
  // 6. HIGH-DEFINITION COCKPIT PBR TEXTURES (LEATHER, POWDERCOAT, CARPET,
  //    GMA 1347 AUDIO PANEL, STANDBY ANALOG GAUGES & WHISKEY COMPASS)
  // =========================================================================

  // 6A. 1024x1024 Pebbled Aviation Leather (Albedo + Bump) with Contrast Stitching
  const lSize = 1024;
  const leatherAlbC = document.createElement('canvas');
  leatherAlbC.width = lSize;
  leatherAlbC.height = lSize;
  const lactx = leatherAlbC.getContext('2d')!;
  lactx.fillStyle = '#26282d';
  lactx.fillRect(0, 0, lSize, lSize);

  const leatherBumpC = document.createElement('canvas');
  leatherBumpC.width = lSize;
  leatherBumpC.height = lSize;
  const lbctx = leatherBumpC.getContext('2d')!;
  lbctx.fillStyle = '#808080';
  lbctx.fillRect(0, 0, lSize, lSize);

  // Organic pebbled leather grain cells
  for (let i = 0; i < 24000; i++) {
    const x = (i * 193.73 + (i % 7) * 19.3) % lSize;
    const y = (i * 419.17 + (i % 11) * 13.7) % lSize;
    const r = 1.6 + (i % 4) * 0.7;
    const v = 30 + ((i * 29) % 18);
    lactx.fillStyle = `rgb(${v + 2}, ${v + 2}, ${v + 5})`;
    lactx.beginPath();
    lactx.arc(x, y, r, 0, Math.PI * 2);
    lactx.fill();

    const bv = 104 + ((i * 37) % 48);
    lbctx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    lbctx.beginPath();
    lbctx.arc(x, y, r, 0, Math.PI * 2);
    lbctx.fill();
  }

  // Subtle leather bolster pleat grooves & twin aviation contrast stitching
  for (const sy of [190, 512, 834]) {
    lactx.strokeStyle = 'rgba(10, 11, 13, 0.75)';
    lactx.lineWidth = 4;
    lactx.beginPath();
    lactx.moveTo(0, sy);
    lactx.lineTo(lSize, sy);
    lactx.stroke();

    lbctx.strokeStyle = '#282828';
    lbctx.lineWidth = 5;
    lbctx.beginPath();
    lbctx.moveTo(0, sy);
    lbctx.lineTo(lSize, sy);
    lbctx.stroke();

    // Twin stitch dashes flanking each seam
    lactx.strokeStyle = 'rgba(182, 176, 166, 0.48)';
    lactx.lineWidth = 2;
    lactx.setLineDash([8, 6]);
    for (const off of [-10, 10]) {
      lactx.beginPath();
      lactx.moveTo(0, sy + off);
      lactx.lineTo(lSize, sy + off);
      lactx.stroke();
    }
    lactx.setLineDash([]);
  }

  const leatherAlbedo = new THREE.CanvasTexture(leatherAlbC);
  leatherAlbedo.colorSpace = THREE.SRGBColorSpace;
  leatherAlbedo.wrapS = THREE.RepeatWrapping;
  leatherAlbedo.wrapT = THREE.RepeatWrapping;
  leatherAlbedo.anisotropy = maxAnisotropy;
  textures.push(leatherAlbedo);

  const leatherBump = new THREE.CanvasTexture(leatherBumpC);
  leatherBump.wrapS = THREE.RepeatWrapping;
  leatherBump.wrapT = THREE.RepeatWrapping;
  leatherBump.anisotropy = maxAnisotropy;
  textures.push(leatherBump);

  // 6B. 1024x1024 Matte Aviation Instrument Panel Crinkle Powdercoat (Albedo + Bump)
  const pSize = 1024;
  const panelAlbC = document.createElement('canvas');
  panelAlbC.width = pSize;
  panelAlbC.height = pSize;
  const pactx = panelAlbC.getContext('2d')!;
  pactx.fillStyle = '#1b1d22';
  pactx.fillRect(0, 0, pSize, pSize);

  const panelBumpC = document.createElement('canvas');
  panelBumpC.width = pSize;
  panelBumpC.height = pSize;
  const pbctx = panelBumpC.getContext('2d')!;
  pbctx.fillStyle = '#808080';
  pbctx.fillRect(0, 0, pSize, pSize);

  for (let i = 0; i < 36000; i++) {
    const x = (i * 211.31) % pSize;
    const y = (i * 547.83) % pSize;
    const v = 22 + ((i * 23) % 16);
    pactx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
    pactx.fillRect(x, y, 2, 2);

    const bv = 98 + ((i * 41) % 60);
    pbctx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    pbctx.fillRect(x, y, 2, 2);
  }

  const panelCoatAlbedo = new THREE.CanvasTexture(panelAlbC);
  panelCoatAlbedo.colorSpace = THREE.SRGBColorSpace;
  panelCoatAlbedo.wrapS = THREE.RepeatWrapping;
  panelCoatAlbedo.wrapT = THREE.RepeatWrapping;
  panelCoatAlbedo.repeat.set(2, 2);
  panelCoatAlbedo.anisotropy = maxAnisotropy;
  textures.push(panelCoatAlbedo);

  const panelCoatBump = new THREE.CanvasTexture(panelBumpC);
  panelCoatBump.wrapS = THREE.RepeatWrapping;
  panelCoatBump.wrapT = THREE.RepeatWrapping;
  panelCoatBump.repeat.set(2, 2);
  panelCoatBump.anisotropy = maxAnisotropy;
  textures.push(panelCoatBump);

  // 6C. 512x512 Charcoal Loop-Pile Aviation Cabin Carpet (Albedo + Bump)
  const cSize = 512;
  const carpAlbC = document.createElement('canvas');
  carpAlbC.width = cSize;
  carpAlbC.height = cSize;
  const cactx = carpAlbC.getContext('2d')!;
  cactx.fillStyle = '#181a1e';
  cactx.fillRect(0, 0, cSize, cSize);

  const carpBumpC = document.createElement('canvas');
  carpBumpC.width = cSize;
  carpBumpC.height = cSize;
  const cbctx = carpBumpC.getContext('2d')!;
  cbctx.fillStyle = '#808080';
  cbctx.fillRect(0, 0, cSize, cSize);

  for (let y = 0; y < cSize; y += 3) {
    for (let x = 0; x < cSize; x += 3) {
      const h = ((x * 37 + y * 91) ^ (x * 13)) & 31;
      const v = 18 + h;
      cactx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
      cactx.fillRect(x, y, 2.5, 2.5);
      const bv = 80 + h * 3;
      cbctx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      cbctx.fillRect(x, y, 2.5, 2.5);
    }
  }
  const carpetAlbedo = new THREE.CanvasTexture(carpAlbC);
  carpetAlbedo.colorSpace = THREE.SRGBColorSpace;
  carpetAlbedo.wrapS = THREE.RepeatWrapping;
  carpetAlbedo.wrapT = THREE.RepeatWrapping;
  carpetAlbedo.repeat.set(3, 4);
  carpetAlbedo.anisotropy = maxAnisotropy;
  textures.push(carpetAlbedo);

  const carpetBump = new THREE.CanvasTexture(carpBumpC);
  carpetBump.wrapS = THREE.RepeatWrapping;
  carpetBump.wrapT = THREE.RepeatWrapping;
  carpetBump.repeat.set(3, 4);
  carpetBump.anisotropy = maxAnisotropy;
  textures.push(carpetBump);

  // 6D. 512x1024 Garmin GMA 1347 Vertical Audio Panel Faceplate
  const apC = document.createElement('canvas');
  apC.width = 256;
  apC.height = 768;
  const ap = apC.getContext('2d')!;
  ap.fillStyle = '#14171c';
  ap.fillRect(0, 0, 256, 768);
  ap.strokeStyle = '#333b48';
  ap.lineWidth = 4;
  ap.strokeRect(4, 4, 248, 760);

  // GARMIN header logo
  ap.fillStyle = '#e5e7eb';
  ap.font = '700 22px sans-serif';
  ap.textAlign = 'center';
  ap.fillText('GARMIN', 128, 38);
  ap.fillStyle = '#64748b';
  ap.font = '600 12px monospace';
  ap.fillText('GMA 1347', 128, 56);

  const apRows: [string, string, boolean, boolean][] = [
    ['COM1 MIC', 'COM1', true, true],
    ['COM2 MIC', 'COM2', false, true],
    ['COM3 MIC', 'COM3', false, false],
    ['COM 1/2', 'TEL', false, false],
    ['PA', 'SPKR', false, false],
    ['MKR/MUTE', 'HI SENS', false, false],
    ['DME', 'NAV1', false, true],
    ['ADF', 'NAV2', false, false],
    ['AUX', 'MAN SQ', false, false],
    ['PLAY', 'PILOT', false, true],
    ['COPLT', 'PASS', true, false],
  ];
  apRows.forEach(([lText, rText, lOn, rOn], idx) => {
    const ry = 82 + idx * 48;
    for (const [col, txt, lit] of [
      [0, lText, lOn],
      [1, rText, rOn],
    ] as const) {
      const bx = col === 0 ? 18 : 136;
      ap.fillStyle = '#1f242d';
      ap.fillRect(bx, ry, 102, 36);
      ap.strokeStyle = '#475569';
      ap.lineWidth = 1.5;
      ap.strokeRect(bx, ry, 102, 36);
      // Green LED status bar at top of button
      ap.fillStyle = lit ? '#22c55e' : '#1e293b';
      ap.fillRect(bx + 26, ry + 5, 50, 4);
      ap.fillStyle = '#e2e8f0';
      ap.font = '600 13px monospace';
      ap.textAlign = 'center';
      ap.fillText(txt, bx + 51, ry + 26);
    }
  });

  // Lower intercom rotary dial silkscreen & red DISPLAY BACKUP button
  ap.fillStyle = '#94a3b8';
  ap.font = '600 11px monospace';
  ap.fillText('PILOT / COPLT VOL', 128, 632);
  ap.fillStyle = '#dc2626';
  ap.fillRect(56, 688, 144, 48);
  ap.strokeStyle = '#fca5a5';
  ap.lineWidth = 2;
  ap.strokeRect(56, 688, 144, 48);
  ap.fillStyle = '#ffffff';
  ap.font = '700 13px monospace';
  ap.fillText('DISPLAY', 128, 709);
  ap.fillText('BACKUP', 128, 726);

  const audioPanelMap = new THREE.CanvasTexture(apC);
  audioPanelMap.colorSpace = THREE.SRGBColorSpace;
  audioPanelMap.anisotropy = maxAnisotropy;
  textures.push(audioPanelMap);

  // 6E. 512x512 Standby Analog Airspeed Indicator (ASI)
  const asiC = document.createElement('canvas');
  asiC.width = 512;
  asiC.height = 512;
  const asi = asiC.getContext('2d')!;
  asi.fillStyle = '#0d1015';
  asi.fillRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  const rad = 224;
  // Colored V-speed operating arcs (40..200 kt mapped around dial)
  const ktToAng = (kt: number) => -Math.PI / 2 + ((kt - 30) / 170) * Math.PI * 1.82;
  const drawArc = (k1: number, k2: number, r: number, lw: number, col: string) => {
    asi.strokeStyle = col;
    asi.lineWidth = lw;
    asi.beginPath();
    asi.arc(cx, cy, r, ktToAng(k1), ktToAng(k2));
    asi.stroke();
  };
  drawArc(40, 85, rad - 18, 10, '#f8fafc'); // White flap range
  drawArc(48, 129, rad - 8, 12, '#22c55e'); // Green normal range
  drawArc(129, 163, rad - 8, 12, '#facc15'); // Yellow caution range
  // Red Vne radial line at 163 kt
  const vneA = ktToAng(163);
  asi.strokeStyle = '#ef4444';
  asi.lineWidth = 7;
  asi.beginPath();
  asi.moveTo(cx + Math.cos(vneA) * (rad - 36), cy + Math.sin(vneA) * (rad - 36));
  asi.lineTo(cx + Math.cos(vneA) * (rad + 2), cy + Math.sin(vneA) * (rad + 2));
  asi.stroke();

  // Ticks and labels
  for (let k = 40; k <= 200; k += 5) {
    const a = ktToAng(k);
    const major = k % 20 === 0;
    const mid = k % 10 === 0;
    asi.strokeStyle = '#f8fafc';
    asi.lineWidth = major ? 4 : mid ? 2.5 : 1.5;
    asi.beginPath();
    asi.moveTo(
      cx + Math.cos(a) * (rad - (major ? 34 : mid ? 24 : 16)),
      cy + Math.sin(a) * (rad - (major ? 34 : mid ? 24 : 16))
    );
    asi.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    asi.stroke();
    if (major) {
      asi.fillStyle = '#f8fafc';
      asi.font = '700 28px monospace';
      asi.textAlign = 'center';
      asi.textBaseline = 'middle';
      asi.fillText(`${k}`, cx + Math.cos(a) * (rad - 64), cy + Math.sin(a) * (rad - 64));
    }
  }
  asi.fillStyle = '#cbd5e1';
  asi.font = '700 24px sans-serif';
  asi.textAlign = 'center';
  asi.fillText('AIRSPEED', cx, cy - 68);
  asi.font = '600 18px monospace';
  asi.fillText('KNOTS', cx, cy + 78);
  // White pointer needle resting at 0 / 35 kt
  const nAng = ktToAng(34);
  asi.strokeStyle = '#ffffff';
  asi.lineWidth = 9;
  asi.beginPath();
  asi.moveTo(cx - Math.cos(nAng) * 44, cy - Math.sin(nAng) * 44);
  asi.lineTo(cx + Math.cos(nAng) * (rad - 24), cy + Math.sin(nAng) * (rad - 24));
  asi.stroke();
  asi.fillStyle = '#1e293b';
  asi.beginPath();
  asi.arc(cx, cy, 24, 0, Math.PI * 2);
  asi.fill();
  asi.strokeStyle = '#94a3b8';
  asi.lineWidth = 3;
  asi.stroke();

  const standbyAsiMap = new THREE.CanvasTexture(asiC);
  standbyAsiMap.colorSpace = THREE.SRGBColorSpace;
  standbyAsiMap.anisotropy = maxAnisotropy;
  textures.push(standbyAsiMap);

  // 6F. 512x512 Standby Analog Attitude Indicator (Artificial Horizon)
  const aiC = document.createElement('canvas');
  aiC.width = 512;
  aiC.height = 512;
  const ai = aiC.getContext('2d')!;
  ai.fillStyle = '#0d1015';
  ai.fillRect(0, 0, 512, 512);
  ai.save();
  ai.beginPath();
  ai.arc(cx, cy, 206, 0, Math.PI * 2);
  ai.clip();
  const sG = ai.createLinearGradient(0, 50, 0, cy);
  sG.addColorStop(0, '#1357a6');
  sG.addColorStop(1, '#3b9be8');
  ai.fillStyle = sG;
  ai.fillRect(40, 40, 432, cy - 40);
  const gG = ai.createLinearGradient(0, cy, 0, 470);
  gG.addColorStop(0, '#7c4e24');
  gG.addColorStop(1, '#3b210e');
  ai.fillStyle = gG;
  ai.fillRect(40, cy, 432, 220);
  // Horizon + pitch ticks
  ai.strokeStyle = '#ffffff';
  ai.lineWidth = 4;
  ai.beginPath();
  ai.moveTo(40, cy);
  ai.lineTo(472, cy);
  ai.stroke();
  for (const d of [-20, -10, 10, 20]) {
    const y = cy - d * 4.5;
    const hw = Math.abs(d) === 20 ? 54 : 34;
    ai.lineWidth = 3;
    ai.beginPath();
    ai.moveTo(cx - hw, y);
    ai.lineTo(cx + hw, y);
    ai.stroke();
  }
  ai.restore();
  // Bank ticks ring around top
  for (const deg of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const a = -Math.PI / 2 + (deg * Math.PI) / 180;
    ai.strokeStyle = deg === 0 ? '#f97316' : '#f8fafc';
    ai.lineWidth = deg % 30 === 0 ? 5 : 2.5;
    ai.beginPath();
    ai.moveTo(cx + Math.cos(a) * 194, cy + Math.sin(a) * 194);
    ai.lineTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
    ai.stroke();
  }
  // Orange fixed miniature airplane wings
  ai.strokeStyle = '#f97316';
  ai.lineWidth = 10;
  ai.lineCap = 'round';
  ai.beginPath();
  ai.moveTo(cx - 110, cy);
  ai.lineTo(cx - 28, cy);
  ai.lineTo(cx - 28, cy + 20);
  ai.moveTo(cx + 110, cy);
  ai.lineTo(cx + 28, cy);
  ai.lineTo(cx + 28, cy + 20);
  ai.stroke();
  ai.fillStyle = '#f97316';
  ai.beginPath();
  ai.arc(cx, cy, 8, 0, Math.PI * 2);
  ai.fill();

  const standbyAiMap = new THREE.CanvasTexture(aiC);
  standbyAiMap.colorSpace = THREE.SRGBColorSpace;
  standbyAiMap.anisotropy = maxAnisotropy;
  textures.push(standbyAiMap);

  // 6G. 512x512 Standby Analog Altimeter
  const altC = document.createElement('canvas');
  altC.width = 512;
  altC.height = 512;
  const alt = altC.getContext('2d')!;
  alt.fillStyle = '#0d1015';
  alt.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 50; i++) {
    const a = -Math.PI / 2 + (i / 50) * Math.PI * 2;
    const major = i % 5 === 0;
    alt.strokeStyle = '#f8fafc';
    alt.lineWidth = major ? 4.5 : 2;
    alt.beginPath();
    alt.moveTo(cx + Math.cos(a) * (rad - (major ? 30 : 16)), cy + Math.sin(a) * (rad - (major ? 30 : 16)));
    alt.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    alt.stroke();
    if (major) {
      alt.fillStyle = '#f8fafc';
      alt.font = '700 36px monospace';
      alt.textAlign = 'center';
      alt.textBaseline = 'middle';
      alt.fillText(`${i / 5}`, cx + Math.cos(a) * (rad - 64), cy + Math.sin(a) * (rad - 64));
    }
  }
  alt.fillStyle = '#cbd5e1';
  alt.font = '700 22px sans-serif';
  alt.textAlign = 'center';
  alt.fillText('ALT', cx, cy - 72);
  // Kollsman Baro Window at 3 o'clock
  alt.fillStyle = '#030508';
  alt.fillRect(cx + 80, cy - 22, 92, 44);
  alt.strokeStyle = '#64748b';
  alt.lineWidth = 2;
  alt.strokeRect(cx + 80, cy - 22, 92, 44);
  alt.fillStyle = '#f8fafc';
  alt.font = '700 22px monospace';
  alt.fillText('29.92', cx + 126, cy + 2);
  // 1000-ft broad stubby hand + 100-ft long needle
  alt.strokeStyle = '#ffffff';
  alt.lineWidth = 14;
  alt.beginPath();
  alt.moveTo(cx, cy);
  alt.lineTo(cx + 22, cy - 108);
  alt.stroke();
  alt.lineWidth = 8;
  alt.beginPath();
  alt.moveTo(cx, cy + 36);
  alt.lineTo(cx + 4, cy - 186);
  alt.stroke();
  alt.fillStyle = '#1e293b';
  alt.beginPath();
  alt.arc(cx, cy, 22, 0, Math.PI * 2);
  alt.fill();

  const standbyAltMap = new THREE.CanvasTexture(altC);
  standbyAltMap.colorSpace = THREE.SRGBColorSpace;
  standbyAltMap.anisotropy = maxAnisotropy;
  textures.push(standbyAltMap);

  // 6H. 256x128 Whiskey Magnetic Compass Floating Card
  const cmpC = document.createElement('canvas');
  cmpC.width = 256;
  cmpC.height = 128;
  const cmp = cmpC.getContext('2d')!;
  cmp.fillStyle = '#0b0e12';
  cmp.fillRect(0, 0, 256, 128);
  cmp.strokeStyle = '#f8fafc';
  cmp.fillStyle = '#f8fafc';
  cmp.font = '700 26px monospace';
  cmp.textAlign = 'center';
  const marks = ['24', 'W', '30', '33', 'N'];
  marks.forEach((m, i) => {
    const x = 24 + i * 52;
    cmp.fillText(m, x, 72);
    cmp.lineWidth = 2;
    cmp.beginPath();
    cmp.moveTo(x, 22);
    cmp.lineTo(x, 42);
    cmp.stroke();
  });
  // White vertical center lubber line
  cmp.strokeStyle = '#facc15';
  cmp.lineWidth = 3;
  cmp.beginPath();
  cmp.moveTo(128, 0);
  cmp.lineTo(128, 128);
  cmp.stroke();
  const compassCardMap = new THREE.CanvasTexture(cmpC);
  compassCardMap.colorSpace = THREE.SRGBColorSpace;
  compassCardMap.anisotropy = maxAnisotropy;
  textures.push(compassCardMap);

  // =========================================================================
  // 7. FAA REGISTRATION DECAL (N172SP), COCKPIT SILKSCREEN PLACARDS & TRANSPONDER
  // =========================================================================

  // 7A. FAA Registration Tail Number Decal ("N172SP") — transparent alpha with subtle metallic drop edge
  const regC = document.createElement('canvas');
  regC.width = 1024;
  regC.height = 256;
  const reg = regC.getContext('2d')!;
  reg.clearRect(0, 0, 1024, 256);
  reg.save();
  reg.transform(1, 0, -0.14, 1, 24, 0);
  reg.font = '800 156px "Inter", "Segoe UI", Arial, sans-serif';
  reg.textAlign = 'center';
  reg.textBaseline = 'middle';
  // Subtle silver shadow outline
  reg.fillStyle = 'rgba(160, 168, 178, 0.92)';
  reg.fillText('N172SP', 518, 134);
  // Crisp executive graphite lettering
  reg.fillStyle = '#181b20';
  reg.fillText('N172SP', 512, 128);
  reg.restore();
  const registrationDecalMap = new THREE.CanvasTexture(regC);
  registrationDecalMap.colorSpace = THREE.SRGBColorSpace;
  registrationDecalMap.anisotropy = maxAnisotropy;
  textures.push(registrationDecalMap);

  // Helper for crisp anodized aluminum/matte black aviation silkscreen placards
  const makePlacardTex = (
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#111418';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4d8df';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(w, h) * 0.025));
    ctx.strokeRect(4, 4, w - 8, h - 8);
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    textures.push(tex);
    return tex;
  };

  // 7B. Master / Avionics / Fuel Pump Subpanel Placard
  const placardMasterMap = makePlacardTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Red MASTER header band on left
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(10, 10, 178, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px monospace';
    ctx.fillText('MASTER', 99, 29);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 18px monospace';
    ctx.fillText('ALT', 54, 78);
    ctx.fillText('BAT', 142, 78);

    // Divider line
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(198, 12);
    ctx.lineTo(198, h - 12);
    ctx.stroke();

    // AVIONICS header band
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(208, 10, 172, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px monospace';
    ctx.fillText('AVIONICS', 294, 29);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 17px monospace';
    ctx.fillText('BUS 1', 252, 78);
    ctx.fillText('BUS 2', 336, 78);

    // Fuel pump label on right
    ctx.strokeStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(390, 12);
    ctx.lineTo(390, h - 12);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px monospace';
    ctx.fillText('FUEL', 448, 34);
    ctx.fillText('PUMP', 448, 56);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px monospace';
    ctx.fillText('ON / OFF', 448, 92);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px monospace';
    ctx.fillText('ON', 99, 108);
    ctx.fillText('ON', 294, 108);
  });

  // 7C. Magneto Ignition Key Bezel ("OFF  R  L  BOTH  START")
  const placardMagMap = makePlacardTex(256, 256, (ctx, w, h) => {
    const mx = w / 2;
    const my = h / 2 + 16;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx, my, 58, 0, Math.PI * 2);
    ctx.stroke();
    const labels: [string, number][] = [
      ['OFF', -Math.PI * 0.85],
      ['R', -Math.PI * 0.65],
      ['L', -Math.PI * 0.45],
      ['BOTH', -Math.PI * 0.22],
      ['START', 0.04],
    ];
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [txt, ang] of labels) {
      ctx.fillText(txt, mx + Math.cos(ang) * 90, my + Math.sin(ang) * 90);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px monospace';
    ctx.fillText('MAGNETOS', mx, h - 24);
  });

  // 7D. Wing Flaps Detent Gate Placard ("UP / 10° / 20° / 30°")
  const placardFlapMap = makePlacardTex(192, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WING FLAPS', w / 2, 32);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(46, 56);
    ctx.lineTo(46, h - 24);
    ctx.stroke();
    const detents: [string, number][] = [
      ['UP', 72],
      ['10°', 120],
      ['20°', 168],
      ['30°', 216],
    ];
    ctx.font = '700 24px monospace';
    ctx.textAlign = 'left';
    for (const [lbl, y] of detents) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(36, y - 3, 22, 6);
      ctx.fillText(lbl, 74, y + 8);
    }
  });

  // 7E. Fuel Shutoff Valve Placard
  const placardShutoffMap = makePlacardTex(256, 128, (ctx, w) => {
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(10, 10, w - 20, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUEL SHUTOFF', w / 2, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 18px monospace';
    ctx.fillText('PUSH ON', w / 2, 74);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '700 16px monospace';
    ctx.fillText('PULL OFF', w / 2, 102);
  });

  // 7F. Floor Fuel Selector Placard ("LEFT / BOTH / RIGHT")
  const placardFuelSelMap = makePlacardTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUEL SELECTOR', w / 2, 30);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px monospace';
    ctx.fillText('BOTH', w / 2, 72);
    ctx.fillText('LEFT', 52, h / 2 + 12);
    ctx.fillText('RIGHT', w - 54, h / 2 + 12);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px monospace';
    ctx.fillText('BOTH ON FOR', w / 2, h - 42);
    ctx.fillText('TAKEOFF & LAND', w / 2, h - 22);
  });

  // 7G. Garmin GTX Transponder + Quartz Hobbs Hour Meter Faceplate
  const xpdrC = document.createElement('canvas');
  xpdrC.width = 512;
  xpdrC.height = 256;
  const xp = xpdrC.getContext('2d')!;
  xp.fillStyle = '#14171c';
  xp.fillRect(0, 0, 512, 256);
  xp.strokeStyle = '#334155';
  xp.lineWidth = 4;
  xp.strokeRect(4, 4, 504, 248);

  // Upper Garmin GTX 335 Transponder Unit
  xp.fillStyle = '#e2e8f0';
  xp.font = '700 16px sans-serif';
  xp.fillText('GARMIN GTX 335', 18, 30);
  // Illuminated LCD screen
  xp.fillStyle = '#071320';
  xp.fillRect(16, 42, 300, 82);
  xp.strokeStyle = '#38bdf8';
  xp.lineWidth = 2;
  xp.strokeRect(16, 42, 300, 82);
  xp.fillStyle = '#22c55e';
  xp.font = '700 15px monospace';
  xp.fillText('ALT', 28, 66);
  xp.fillStyle = '#f8fafc';
  xp.font = '700 44px monospace';
  xp.fillText('1200', 84, 96);
  xp.fillStyle = '#38bdf8';
  xp.font = '600 15px monospace';
  xp.fillText('FL 002', 228, 66);
  xp.fillStyle = '#94a3b8';
  xp.fillText('ADS-B', 228, 108);

  // Mode softkeys on right of GTX
  const gtxKeys = ['IDENT', 'VFR', 'STBY', 'ON', 'ALT', 'FUNC'];
  gtxKeys.forEach((k, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const kx = 330 + col * 84;
    const ky = 22 + row * 36;
    xp.fillStyle = '#242933';
    xp.fillRect(kx, ky, 76, 28);
    xp.strokeStyle = '#475569';
    xp.lineWidth = 1.5;
    xp.strokeRect(kx, ky, 76, 28);
    xp.fillStyle = '#e2e8f0';
    xp.font = '700 13px monospace';
    xp.textAlign = 'center';
    xp.fillText(k, kx + 38, ky + 19);
  });

  // Lower divider & Quartz Hobbs Meter + ELT Switch
  xp.strokeStyle = '#334155';
  xp.lineWidth = 2;
  xp.beginPath();
  xp.moveTo(14, 144);
  xp.lineTo(498, 144);
  xp.stroke();

  xp.textAlign = 'left';
  xp.fillStyle = '#cbd5e1';
  xp.font = '700 15px monospace';
  xp.fillText('HOBBS HOURS', 24, 174);
  // Mechanical odometer drums
  const digits = ['0', '4', '8', '2', '6'];
  digits.forEach((d, idx) => {
    const dx = 24 + idx * 38;
    xp.fillStyle = idx === 4 ? '#f1f5f9' : '#0b0e12';
    xp.fillRect(dx, 186, 32, 46);
    xp.strokeStyle = '#475569';
    xp.lineWidth = 1.5;
    xp.strokeRect(dx, 186, 32, 46);
    xp.fillStyle = idx === 4 ? '#0f172a' : '#f8fafc';
    xp.font = '700 28px monospace';
    xp.textAlign = 'center';
    xp.fillText(d, dx + 16, 219);
  });
  xp.fillStyle = '#94a3b8';
  xp.font = '600 13px monospace';
  xp.textAlign = 'left';
  xp.fillText('1/10', 222, 224);

  // Red ELT 406 MHz Remote Switch box
  xp.fillStyle = '#7f1d1d';
  xp.fillRect(320, 160, 168, 76);
  xp.strokeStyle = '#fca5a5';
  xp.lineWidth = 2;
  xp.strokeRect(320, 160, 168, 76);
  xp.fillStyle = '#ffffff';
  xp.font = '700 16px monospace';
  xp.textAlign = 'center';
  xp.fillText('ELT 406 MHz', 404, 184);
  xp.fillStyle = '#fca5a5';
  xp.font = '600 13px monospace';
  xp.fillText('ON · ARM · RESET', 404, 214);

  const transponderMap = new THREE.CanvasTexture(xpdrC);
  transponderMap.colorSpace = THREE.SRGBColorSpace;
  transponderMap.anisotropy = maxAnisotropy;
  textures.push(transponderMap);

  // =========================================================================
  // 8. PROCEDURAL MOWED AIRFIELD TURF & DRY SOIL (ALBEDO + BUMP)
  // =========================================================================
  const tSize = 1024;
  const turfAlbC = document.createElement('canvas');
  turfAlbC.width = tSize;
  turfAlbC.height = tSize;
  const tactx = turfAlbC.getContext('2d')!;
  tactx.fillStyle = '#334224';
  tactx.fillRect(0, 0, tSize, tSize);

  // Wide alternating airfield mower bands (subtle golden-hour olive / sage contrast)
  const bandW = 128;
  for (let bx = 0; bx < tSize; bx += bandW) {
    tactx.fillStyle = (bx / bandW) % 2 === 0 ? 'rgba(64, 82, 42, 0.42)' : 'rgba(38, 52, 26, 0.36)';
    tactx.fillRect(bx, 0, bandW, tSize);
  }

  // Organic sun-baked soil & dry thatch variation patches
  for (let i = 0; i < 110; i++) {
    const px = (i * 211 + 53) % tSize;
    const py = (i * 367 + 89) % tSize;
    const pr = 42 + (i % 6) * 28;
    const g = tactx.createRadialGradient(px, py, 6, px, py, pr);
    const col =
      i % 3 === 0
        ? 'rgba(98, 86, 48, 0.24)'
        : i % 3 === 1
          ? 'rgba(42, 62, 28, 0.26)'
          : 'rgba(116, 94, 54, 0.18)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    tactx.fillStyle = g;
    tactx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Dense grass blade micro-speckles
  for (let i = 0; i < 42000; i++) {
    const gx = (i * 257.31) % tSize;
    const gy = (i * 613.79) % tSize;
    const r = 46 + ((i * 29) % 44);
    const g = 60 + ((i * 37) % 46);
    const b = 26 + ((i * 19) % 22);
    tactx.fillStyle = `rgb(${r},${g},${b})`;
    tactx.fillRect(gx, gy, i % 4 === 0 ? 3 : 2, i % 3 === 0 ? 4 : 2);
  }

  const airfieldTurfMap = new THREE.CanvasTexture(turfAlbC);
  airfieldTurfMap.colorSpace = THREE.SRGBColorSpace;
  airfieldTurfMap.wrapS = THREE.RepeatWrapping;
  airfieldTurfMap.wrapT = THREE.RepeatWrapping;
  airfieldTurfMap.repeat.set(22, 22);
  airfieldTurfMap.anisotropy = maxAnisotropy;
  textures.push(airfieldTurfMap);

  const turfBumpC = document.createElement('canvas');
  turfBumpC.width = 512;
  turfBumpC.height = 512;
  const tbctx = turfBumpC.getContext('2d')!;
  tbctx.fillStyle = '#808080';
  tbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24000; i++) {
    const gx = (i * 193.7) % 512;
    const gy = (i * 421.3) % 512;
    const v = 76 + ((i * 43) % 104);
    tbctx.fillStyle = `rgb(${v},${v},${v})`;
    tbctx.fillRect(gx, gy, 2, 3);
  }
  const airfieldTurfBump = new THREE.CanvasTexture(turfBumpC);
  airfieldTurfBump.wrapS = THREE.RepeatWrapping;
  airfieldTurfBump.wrapT = THREE.RepeatWrapping;
  airfieldTurfBump.repeat.set(22, 22);
  airfieldTurfBump.anisotropy = maxAnisotropy;
  textures.push(airfieldTurfBump);

  return {
    hangarFloorMap,
    hangarFloorBump,
    hangarFloorRoughness,
    hangarWallBump,
    fuselageAlbedo,
    fuselageBump,
    fuselageRoughness,
    wingAlbedo,
    wingBump,
    wingRoughness,
    brushedMetalBump,
    tireBump,
    contactShadowMap,
    particleGlowMap,
    leatherAlbedo,
    leatherBump,
    panelCoatAlbedo,
    panelCoatBump,
    carpetAlbedo,
    carpetBump,
    audioPanelMap,
    standbyAsiMap,
    standbyAiMap,
    standbyAltMap,
    compassCardMap,
    registrationDecalMap,
    placardMasterMap,
    placardMagMap,
    placardFlapMap,
    placardShutoffMap,
    placardFuelSelMap,
    transponderMap,
    airfieldTurfMap,
    airfieldTurfBump,
    dispose: () => {
      for (const tex of textures) tex.dispose();
    },
  };
}
