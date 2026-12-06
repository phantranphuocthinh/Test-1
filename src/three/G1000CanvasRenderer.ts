import * as THREE from 'three';
import { AircraftState } from '../core/AircraftState';

const FONT_MONO = '"IBM Plex Mono", ui-monospace, monospace';
const FONT_SANS = '"Plus Jakarta Sans", system-ui, sans-serif';

/**
 * Helper to draw beveled Garmin G1000 bottom softkey bar (12 authentic keys).
 */
function drawSoftkeyBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  keys: readonly string[],
  activeIndex: number,
  alertIndex = -1
): void {
  const barH = 34;
  const y = h - barH;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, y, w, barH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(w, y);
  ctx.stroke();

  const kw = w / keys.length;
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  keys.forEach((label, i) => {
    const kx = i * kw;
    const isActive = i === activeIndex;
    const isAlert = i === alertIndex;

    if (label) {
      ctx.fillStyle = isAlert ? '#d97706' : isActive ? '#e2e8f0' : '#0f172a';
      ctx.fillRect(kx + 2, y + 3, kw - 4, barH - 6);
      ctx.strokeStyle = isAlert ? '#fbbf24' : isActive ? '#ffffff' : '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(kx + 2, y + 3, kw - 4, barH - 6);

      ctx.fillStyle = isAlert ? '#000000' : isActive ? '#020617' : '#e2e8f0';
      ctx.fillText(label, kx + kw / 2, y + barH / 2 + 1);
    }
  });
  ctx.textBaseline = 'alphabetic';
}

/**
 * Renders a photorealistic 1024x768 Garmin G1000 NAV III Primary Flight Display (PFD)
 * strictly driven by centralized AircraftState.
 */
export function drawG1000Pfd(ctx: CanvasRenderingContext2D, state: AircraftState): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // Unpowered dark LCD panel with subtle anti-glare sheen
  if (!state.avionics.pfdPowered) {
    const offGrad = ctx.createLinearGradient(0, 0, w, h);
    offGrad.addColorStop(0, '#090d14');
    offGrad.addColorStop(0.5, '#05070b');
    offGrad.addColorStop(1, '#080b10');
    ctx.fillStyle = offGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a3648';
    ctx.font = `600 22px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('GDU 1040 PFD — UNPOWERED (ESSENTIAL BUS)', w / 2, h / 2);
    return;
  }

  const av = state.avionics;
  const wx = state.weather;
  const headerH = 74;
  const softH = 34;
  const horizonY = Math.round(h * 0.455);
  const centerX = Math.round(w * 0.5);

  // =========================================================================
  // 1. SYNTHETIC VISION / ATTITUDE INDICATOR (SKY + TERRAIN + HORIZON)
  //    Subtle live engine-vibration & wind-gust attitude micro-motion
  // =========================================================================
  const t = state.simTimeSec;
  const rpmNormAtt = Math.min(1, state.engine.rpm / 2400);
  const vibAmp = rpmNormAtt > 0.04 ? 0.14 + 0.20 * rpmNormAtt : 0;
  const gustDelta = Math.max(0, wx.gustSpeedKts - wx.windSpeedKts);
  const gustAmp = wx.turbulence * 1.15 + gustDelta * 0.035;
  const pitchMicroDeg =
    vibAmp * Math.sin(t * 29.0) * 0.55 +
    gustAmp * (Math.sin(t * 1.7) * 0.65 + Math.cos(t * 3.1) * 0.35);
  const rollMicroDeg =
    vibAmp * Math.cos(t * 23.0) * 0.75 +
    gustAmp * (Math.sin(t * 1.3 + 0.9) * 0.8 + Math.sin(t * 2.6) * 0.45);
  const pxPerDeg = 9.2;
  const pitchShiftPx = pitchMicroDeg * pxPerDeg;
  const rollRad = (rollMicroDeg * Math.PI) / 180;

  // Clip full Attitude Indicator viewport
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, headerH, w, h - headerH - softH);
  ctx.clip();

  // Transform moving horizon world (sky, terrain, SVT ridge, perspective grid, pitch ladder)
  ctx.save();
  ctx.translate(centerX, horizonY);
  ctx.rotate(rollRad);
  ctx.translate(-centerX, -horizonY + pitchShiftPx);

  const skyGrad = ctx.createLinearGradient(0, headerH - 220, 0, horizonY);
  skyGrad.addColorStop(0, '#0c3b7a');
  skyGrad.addColorStop(0.55, '#1d67b8');
  skyGrad.addColorStop(0.88, '#4ea0e2');
  skyGrad.addColorStop(1, '#7fc2f0');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-240, headerH - 220, w + 480, horizonY - headerH + 220);

  const gndGrad = ctx.createLinearGradient(0, horizonY, 0, h - softH + 220);
  gndGrad.addColorStop(0, '#80572d');
  gndGrad.addColorStop(0.28, '#664320');
  gndGrad.addColorStop(0.75, '#462d14');
  gndGrad.addColorStop(1, '#2b1a0a');
  ctx.fillStyle = gndGrad;
  ctx.fillRect(-240, horizonY, w + 480, h - softH - horizonY + 220);

  // Distant SVT mountain ridge along horizon
  ctx.fillStyle = 'rgba(72, 102, 74, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-240, horizonY);
  const ridgePts: [number, number][] = [
    [-0.1, -10],
    [0.08, -14],
    [0.18, -28],
    [0.29, -12],
    [0.41, -22],
    [0.52, -8],
    [0.64, -18],
    [0.76, -30],
    [0.88, -16],
    [1.0, -6],
    [1.18, -14],
  ];
  for (const [rx, ry] of ridgePts) {
    ctx.lineTo(w * rx, horizonY + ry);
  }
  ctx.lineTo(w + 240, horizonY);
  ctx.closePath();
  ctx.fill();

  // Subtle SVT ground perspective grid lines
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.10)';
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(centerX + i * 26, horizonY);
    ctx.lineTo(centerX + i * 175, h - softH + 120);
    ctx.stroke();
  }
  for (const gy of [18, 42, 76, 122, 184, 260]) {
    ctx.beginPath();
    ctx.moveTo(-240, horizonY + gy);
    ctx.lineTo(w + 240, horizonY + gy);
    ctx.stroke();
  }

  // Crisp White Artificial Horizon Line
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-240, horizonY);
  ctx.lineTo(w + 240, horizonY);
  ctx.stroke();

  // Detailed Garmin Pitch Ladder (-15°..+20° in 2.5°/5°/10° increments)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 15px ${FONT_SANS}`;
  for (let deg = -15; deg <= 20; deg += 2.5) {
    if (deg === 0) continue;
    const py = horizonY - deg * pxPerDeg;
    if (py + pitchShiftPx < headerH + 68 || py + pitchShiftPx > horizonY + 132) continue;
    const isTen = Math.abs(deg) % 10 === 0;
    const isFive = Math.abs(deg) % 5 === 0;
    const halfW = isTen ? 78 : isFive ? 40 : 20;

    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = isTen ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(centerX - halfW, py);
    ctx.lineTo(centerX + halfW, py);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isTen ? 2.4 : 1.7;
    if (deg < 0) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(centerX - halfW, py);
    ctx.lineTo(centerX + halfW, py);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isTen) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.fillStyle = '#ffffff';
      const txt = `${Math.abs(deg)}`;
      ctx.strokeText(txt, centerX - halfW - 22, py);
      ctx.fillText(txt, centerX - halfW - 22, py);
      ctx.strokeText(txt, centerX + halfW + 22, py);
      ctx.fillText(txt, centerX + halfW + 22, py);
    }
  }
  ctx.restore(); // end moving horizon transform

  // Authentic Circular Roll Scale Arc at Top of Attitude Indicator (Fixed)
  const rollR = 198;
  const rollCy = horizonY;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centerX, rollCy, rollR, -Math.PI * 0.833, -Math.PI * 0.167);
  ctx.stroke();

  const rollMarks = [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60];
  for (const rDeg of rollMarks) {
    const rad = -Math.PI / 2 + (rDeg * Math.PI) / 180;
    const isMajor = Math.abs(rDeg) % 30 === 0;
    const is45 = Math.abs(rDeg) === 45;
    if (rDeg === 0) {
      // Fixed upper white index triangle at 0°
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(centerX, rollCy - rollR);
      ctx.lineTo(centerX - 10, rollCy - rollR - 14);
      ctx.lineTo(centerX + 10, rollCy - rollR - 14);
      ctx.closePath();
      ctx.fill();
    } else {
      const len = isMajor ? 16 : is45 ? 12 : 9;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isMajor ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(centerX + Math.cos(rad) * rollR, rollCy + Math.sin(rad) * rollR);
      ctx.lineTo(centerX + Math.cos(rad) * (rollR + len), rollCy + Math.sin(rad) * (rollR + len));
      ctx.stroke();
    }
  }

  // Lower Roll Sky Pointer Triangle + Slip/Skid Bar rotating with live micro-roll
  ctx.save();
  ctx.translate(centerX, rollCy);
  ctx.rotate(rollRad);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -rollR + 2);
  ctx.lineTo(-10, -rollR + 16);
  ctx.lineTo(10, -rollR + 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Slip/skid inclinometer trapezoid
  const slipPx = Math.max(-8, Math.min(8, rollMicroDeg * 2.2));
  ctx.fillRect(-12 + slipPx, -rollR + 19, 24, 5);
  ctx.strokeRect(-12 + slipPx, -rollR + 19, 24, 5);
  ctx.restore();

  // Magenta Flight Director Command Bars (subtle standby reference behind yellow chevron)
  ctx.fillStyle = '#e879f9';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(centerX, horizonY - 2);
  ctx.lineTo(centerX - 78, horizonY + 22);
  ctx.lineTo(centerX - 68, horizonY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centerX, horizonY - 2);
  ctx.lineTo(centerX + 78, horizonY + 22);
  ctx.lineTo(centerX + 68, horizonY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Authentic Garmin Yellow Split-Wing Aircraft Reference Symbol
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  // Left wing chevron
  ctx.beginPath();
  ctx.moveTo(centerX - 2, horizonY);
  ctx.lineTo(centerX - 88, horizonY + 26);
  ctx.lineTo(centerX - 36, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right wing chevron
  ctx.beginPath();
  ctx.moveTo(centerX + 2, horizonY);
  ctx.lineTo(centerX + 88, horizonY + 26);
  ctx.lineTo(centerX + 36, horizonY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Left & Right outer level bars
  ctx.fillRect(centerX - 146, horizonY - 4, 42, 8);
  ctx.strokeRect(centerX - 146, horizonY - 4, 42, 8);
  ctx.fillRect(centerX + 104, horizonY - 4, 42, 8);
  ctx.strokeRect(centerX + 104, horizonY - 4, 42, 8);

  ctx.restore();

  // =========================================================================
  // 2. TOP RADIO (NAV1/2, COM1/2) & FLIGHT PLAN / AFCS ANNUNCIATOR HEADER
  // =========================================================================
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, w, headerH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(w, headerH);
  ctx.stroke();

  // Vertical header dividers
  for (const dx of [258, 766]) {
    ctx.beginPath();
    ctx.moveTo(dx, 0);
    ctx.lineTo(dx, headerH);
    ctx.stroke();
  }

  // Left NAV1 / NAV2 block
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('NAV1', 12, 27);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(av.nav1StandbyMhz.toFixed(2), 66, 27);
  // Cyan active-tuning highlight box around NAV1 standby
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(61, 10, 68, 22);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('↔', 135, 26);
  ctx.fillStyle = '#22c55e';
  ctx.fillText(av.nav1ActiveMhz.toFixed(2), 156, 27);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillText('SJC', 222, 27);

  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('NAV2', 12, 57);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(av.nav2StandbyMhz.toFixed(2), 66, 57);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(av.nav2ActiveMhz.toFixed(2), 156, 57);

  // Center Active Flight Plan & Autopilot Mode Bar
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(258, 37);
  ctx.lineTo(766, 37);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = '#e879f9';
  ctx.fillText('KPAO → KSQL', 274, 25);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillText('DIS', 418, 25);
  ctx.fillStyle = '#e879f9';
  ctx.fillText('12.4NM', 448, 25);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('BRG', 530, 25);
  ctx.fillStyle = '#e879f9';
  ctx.fillText('314°', 562, 25);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('GPS', 626, 25);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`DA ${av.densityAltitudeFt}FT`, 674, 25);

  // Lower row of center banner: AFCS Flight Director modes
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillStyle = '#22c55e';
  ctx.fillText('ROL', 320, 60);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('AP', 428, 60);
  ctx.fillStyle = '#22c55e';
  ctx.fillText('PIT', 514, 60);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('ALTS', 606, 60);

  // Right COM1 / COM2 block
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = '#22c55e';
  ctx.fillText(av.com1ActiveMhz.toFixed(3), 778, 27);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('↔', 854, 26);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(av.com1StandbyMhz.toFixed(3), 876, 27);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(871, 10, 76, 22);
  ctx.fillStyle = '#22c55e';
  ctx.fillText('COM1', 958, 27);

  ctx.font = `600 15px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(av.com2ActiveMhz.toFixed(3), 778, 57);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(av.com2StandbyMhz.toFixed(3), 876, 57);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('COM2', 958, 57);

  // =========================================================================
  // 3. LEFT SCROLLING AIRSPEED TAPE WITH V-SPEED ARCS & ROLLING DRUM BOX
  // =========================================================================
  const tapeTop = 128;
  const tapeH = 382;
  const tapeMidY = tapeTop + tapeH / 2;
  const iasX = 96;
  const iasW = 112;
  const iasVal = Math.max(0, av.indicatedAirspeedKts);
  const pxPerKt = 5.4;

  // Top empty cyan bug header box
  ctx.fillStyle = '#070b12';
  ctx.fillRect(iasX, tapeTop - 32, iasW, 32);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(iasX, tapeTop - 32, iasW, 32);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('IAS KT', iasX + iasW / 2, tapeTop - 11);

  // Main translucent tape body
  ctx.save();
  ctx.beginPath();
  ctx.rect(iasX, tapeTop, iasW, tapeH);
  ctx.clip();

  ctx.fillStyle = 'rgba(12, 18, 28, 0.72)';
  ctx.fillRect(iasX, tapeTop, iasW, tapeH);

  // V-speed color bands along right inner edge of tape
  const ktToY = (kt: number) => tapeMidY - (kt - iasVal) * pxPerKt;
  const drawSpeedBand = (kMin: number, kMax: number, xOff: number, bw: number, col: string) => {
    const y1 = ktToY(kMax);
    const y2 = ktToY(kMin);
    ctx.fillStyle = col;
    ctx.fillRect(iasX + iasW - xOff - bw, y1, bw, Math.max(0, y2 - y1));
  };
  drawSpeedBand(48, 129, 0, 8, '#22c55e'); // Normal green arc
  drawSpeedBand(129, 163, 0, 8, '#facc15'); // Caution yellow arc
  drawSpeedBand(163, 220, 0, 8, '#ef4444'); // Red Vne overspeed
  drawSpeedBand(40, 85, 8, 5, '#f8fafc'); // White flap operating arc

  // Scrolling 5-kt and 10-kt ticks + bold white labels
  const minK = Math.max(20, Math.floor((iasVal - 45) / 5) * 5);
  const maxK = Math.ceil((iasVal + 45) / 5) * 5;
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let k = minK; k <= maxK; k += 5) {
    const ty = ktToY(k);
    const major = k % 10 === 0;
    ctx.lineWidth = major ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(iasX + iasW - (major ? 22 : 14), ty);
    ctx.lineTo(iasX + iasW - 2, ty);
    ctx.stroke();
    if (major) {
      ctx.fillText(`${k}`, iasX + iasW - 28, ty);
    }
  }

  // V-speed bug tags (Vr 55, Vx 62, Vg 68, Vy 74)
  const vBugs: [number, string][] = [
    [55, 'R'],
    [62, 'X'],
    [68, 'G'],
    [74, 'Y'],
  ];
  for (const [vk, lbl] of vBugs) {
    const vy = ktToY(vk);
    if (vy > tapeTop + 8 && vy < tapeTop + tapeH - 8) {
      ctx.fillStyle = '#090d14';
      ctx.fillRect(iasX + 4, vy - 9, 20, 18);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.strokeRect(iasX + 4, vy - 9, 20, 18);
      ctx.fillStyle = '#38bdf8';
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(lbl, iasX + 14, vy + 1);
    }
  }
  ctx.restore();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(iasX, tapeTop, iasW, tapeH);

  // Pointed Black Digital Airspeed Drum Box
  ctx.fillStyle = '#04060a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(iasX - 6, tapeMidY - 26);
  ctx.lineTo(iasX + iasW - 18, tapeMidY - 26);
  ctx.lineTo(iasX + iasW + 2, tapeMidY);
  ctx.lineTo(iasX + iasW - 18, tapeMidY + 26);
  ctx.lineTo(iasX - 6, tapeMidY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(iasVal)}`, iasX + iasW - 22, tapeMidY + 1);

  // Bottom TAS Readout Box
  ctx.fillStyle = '#070b12';
  ctx.fillRect(iasX, tapeTop + tapeH, iasW, 34);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(iasX, tapeTop + tapeH, iasW, 34);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('TAS', iasX + 8, tapeTop + tapeH + 18);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(av.trueAirspeedKts)}KT`, iasX + iasW - 8, tapeTop + tapeH + 18);

  // =========================================================================
  // 4. RIGHT SCROLLING ALTITUDE TAPE + VERTICAL SPEED INDICATOR (VSI)
  // =========================================================================
  const altW = 128;
  const vsiW = 54;
  const altX = w - altW - vsiW - 24;
  const vsiX = altX + altW + 4;
  const altVal = av.pressureAltitudeFt;
  const pxPerFt = 0.52;

  // Top Cyan Selected Altitude Box
  ctx.fillStyle = '#070b12';
  ctx.fillRect(altX, tapeTop - 32, altW, 32);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(altX, tapeTop - 32, altW, 32);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('3000', altX + altW / 2 + 6, tapeTop - 15);
  // Small cyan altitude bug icon
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(altX + 12, tapeTop - 22, 10, 12);

  // Main Altitude Tape
  ctx.save();
  ctx.beginPath();
  ctx.rect(altX, tapeTop, altW, tapeH);
  ctx.clip();

  ctx.fillStyle = 'rgba(12, 18, 28, 0.72)';
  ctx.fillRect(altX, tapeTop, altW, tapeH);

  const altToY = (ft: number) => tapeMidY - (ft - altVal) * pxPerFt;
  const minFt = Math.floor((altVal - 400) / 20) * 20;
  const maxFt = Math.ceil((altVal + 400) / 20) * 20;
  ctx.strokeStyle = '#f8fafc';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let ft = minFt; ft <= maxFt; ft += 20) {
    const ty = altToY(ft);
    const isHundred = ft % 100 === 0;
    ctx.lineWidth = isHundred ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(altX, ty);
    ctx.lineTo(altX + (isHundred ? 20 : 11), ty);
    ctx.stroke();

    if (isHundred) {
      ctx.font = ft % 500 === 0 ? `700 19px ${FONT_MONO}` : `600 17px ${FONT_MONO}`;
      ctx.fillText(`${ft}`, altX + 26, ty);
    }
  }
  ctx.restore();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(altX, tapeTop, altW, tapeH);

  // Pointed Black Rolling-Drum Altitude Box
  ctx.fillStyle = '#04060a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(altX - 2, tapeMidY);
  ctx.lineTo(altX + 18, tapeMidY - 26);
  ctx.lineTo(altX + altW + 6, tapeMidY - 26);
  ctx.lineTo(altX + altW + 6, tapeMidY + 26);
  ctx.lineTo(altX + 18, tapeMidY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${altVal}`, altX + altW - 4, tapeMidY + 1);

  // Bottom Baro Setting Box
  ctx.fillStyle = '#070b12';
  ctx.fillRect(altX, tapeTop + tapeH, altW, 34);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(altX, tapeTop + tapeH, altW, 34);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${av.baroInHg.toFixed(2)}IN`, altX + altW / 2, tapeTop + tapeH + 18);

  // Adjacent Vertical Speed Indicator (VSI) Scale (-2..+2 x1000 fpm)
  ctx.fillStyle = 'rgba(12, 18, 28, 0.72)';
  ctx.fillRect(vsiX, tapeTop + 34, vsiW, tapeH - 68);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(vsiX, tapeTop + 34, vsiW, tapeH - 68);

  const vsiHalf = (tapeH - 68) / 2 - 14;
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'right';
  for (const v of [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2]) {
    const vy = tapeMidY - (v / 2) * vsiHalf;
    const major = Number.isInteger(v);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(vsiX, vy);
    ctx.lineTo(vsiX + (major ? 14 : 8), vy);
    ctx.stroke();
    if (major && v !== 0) {
      ctx.fillText(`${Math.abs(v)}`, vsiX + vsiW - 8, vy);
    }
  }
  // VSI 0 fpm pointer arrow
  ctx.fillStyle = '#04060a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(vsiX + 2, tapeMidY);
  ctx.lineTo(vsiX + 16, tapeMidY - 10);
  ctx.lineTo(vsiX + vsiW - 2, tapeMidY - 10);
  ctx.lineTo(vsiX + vsiW - 2, tapeMidY + 10);
  ctx.lineTo(vsiX + 16, tapeMidY + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // =========================================================================
  // 5. FULL 360° ROTATABLE HSI COMPASS ROSE + CDI + HEADING BUG
  // =========================================================================
  const hsiCx = centerX;
  const hsiCy = h - 168;
  const hsiR = 114;
  const hdgDeg = 270; // Aircraft parked facing runway heading 270° in hangar

  // Outer translucent disc
  ctx.fillStyle = 'rgba(10, 15, 24, 0.84)';
  ctx.beginPath();
  ctx.arc(hsiCx, hsiCy, hsiR + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Fixed top white heading readout box + HDG / CRS side boxes
  ctx.fillStyle = '#04060a';
  ctx.fillRect(hsiCx - 38, hsiCy - hsiR - 34, 76, 28);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(hsiCx - 38, hsiCy - hsiR - 34, 76, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${String(hdgDeg).padStart(3, '0')}°`, hsiCx, hsiCy - hsiR - 19);

  // Left HDG bug box
  ctx.fillStyle = '#04060a';
  ctx.fillRect(hsiCx - hsiR - 66, hsiCy - hsiR - 10, 82, 26);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(hsiCx - hsiR - 66, hsiCy - hsiR - 10, 82, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('HDG', hsiCx - hsiR - 60, hsiCy - hsiR + 3);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `${String(Math.round(av.headingBugDeg)).padStart(3, '0')}°`,
    hsiCx - hsiR + 11,
    hsiCy - hsiR + 3
  );

  // Right CRS box
  ctx.fillStyle = '#04060a';
  ctx.fillRect(hsiCx + hsiR - 16, hsiCy - hsiR - 10, 82, 26);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(hsiCx + hsiR - 16, hsiCy - hsiR - 10, 82, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('CRS', hsiCx + hsiR - 10, hsiCy - hsiR + 3);
  ctx.fillStyle = '#e879f9';
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText('270°', hsiCx + hsiR + 61, hsiCy - hsiR + 3);

  // Compass ticks & cardinal/numeric labels rotated for current heading
  ctx.save();
  ctx.translate(hsiCx, hsiCy);
  const rotRad = (-hdgDeg * Math.PI) / 180;
  ctx.rotate(rotRad);

  for (let d = 0; d < 360; d += 5) {
    const a = ((d - 90) * Math.PI) / 180;
    const is30 = d % 30 === 0;
    const is10 = d % 10 === 0;
    const len = is10 ? 12 : 6;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = is30 ? 2.2 : is10 ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (hsiR - len), Math.sin(a) * (hsiR - len));
    ctx.lineTo(Math.cos(a) * hsiR, Math.sin(a) * hsiR);
    ctx.stroke();

    if (is30) {
      ctx.save();
      ctx.rotate((d * Math.PI) / 180);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 16px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label =
        d === 0 ? 'N' : d === 90 ? 'E' : d === 180 ? 'S' : d === 270 ? 'W' : String(d / 10);
      ctx.fillText(label, 0, -(hsiR - 25));
      ctx.restore();
    }
  }

  // Notched Cyan Heading Bug riding the outer rim
  ctx.save();
  ctx.rotate((av.headingBugDeg * Math.PI) / 180);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(-11, -hsiR - 1);
  ctx.lineTo(-11, -hsiR + 9);
  ctx.lineTo(-4, -hsiR + 9);
  ctx.lineTo(0, -hsiR + 3);
  ctx.lineTo(4, -hsiR + 9);
  ctx.lineTo(11, -hsiR + 9);
  ctx.lineTo(11, -hsiR - 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Magenta GPS CDI Course Pointer & Deviation Dots
  ctx.save();
  ctx.rotate((270 * Math.PI) / 180);
  ctx.strokeStyle = '#e879f9';
  ctx.fillStyle = '#e879f9';
  ctx.lineWidth = 3;
  // Upper pointer & arrowhead
  ctx.beginPath();
  ctx.moveTo(0, -hsiR + 12);
  ctx.lineTo(0, -40);
  ctx.moveTo(0, 40);
  ctx.lineTo(0, hsiR - 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -hsiR + 8);
  ctx.lineTo(-8, -hsiR + 24);
  ctx.lineTo(8, -hsiR + 24);
  ctx.closePath();
  ctx.fill();
  // Centered CDI bar & TO triangle
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(-7, -36);
  ctx.lineTo(7, -36);
  ctx.closePath();
  ctx.fill();
  // 4 lateral deviation dots
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  for (const dx of [-44, -22, 22, 44]) {
    ctx.beginPath();
    ctx.arc(dx, 0, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore(); // end compass rotation

  // Fixed White Lubber Triangle & Center Aircraft Silhouette
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(hsiCx, hsiCy - hsiR + 4);
  ctx.lineTo(hsiCx - 7, hsiCy - hsiR - 6);
  ctx.lineTo(hsiCx + 7, hsiCy - hsiR - 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(hsiCx - 2, hsiCy - 16, 4, 30);
  ctx.fillRect(hsiCx - 16, hsiCy - 4, 32, 4);
  ctx.fillRect(hsiCx - 7, hsiCy + 10, 14, 3);

  // Small GPS / ENR labels inside HSI
  ctx.fillStyle = '#e879f9';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('GPS', hsiCx - 58, hsiCy - 28);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText('ENR', hsiCx + 58, hsiCy - 28);

  // =========================================================================
  // 6. BOTTOM-LEFT INSET MOVING MAP + WIND VECTOR + STATUS STRIP + CAS ALERTS
  // =========================================================================
  const mapX = 16;
  const mapY = h - 224;
  const mapW = 198;
  const mapH = 152;
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapW, mapH);
  ctx.clip();

  // Terrain & shoreline in inset map
  ctx.fillStyle = '#1b3525';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.fillStyle = '#0e2d52';
  ctx.beginPath();
  ctx.moveTo(mapX + 125, mapY);
  ctx.lineTo(mapX + mapW, mapY);
  ctx.lineTo(mapX + mapW, mapY + mapH);
  ctx.lineTo(mapX + 150, mapY + mapH);
  ctx.quadraticCurveTo(mapX + 115, mapY + 82, mapX + 125, mapY);
  ctx.fill();

  // Range ring & KPAO runway + magenta track
  const mcx = mapX + mapW * 0.5;
  const mcy = mapY + mapH * 0.55;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(mcx, mcy, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(mcx, mcy);
  ctx.lineTo(mcx - 52, mapY + 14);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('KPAO', mcx + 10, mcy + 4);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('5NM', mapX + 6, mapY + 16);
  // Mini aircraft triangle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mcx, mcy - 7);
  ctx.lineTo(mcx - 5, mcy + 6);
  ctx.lineTo(mcx + 5, mcy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  // Wind Vector Data Box (between Inset Map and HSI)
  const wbx = 224;
  const wby = h - 224;
  ctx.fillStyle = 'rgba(7, 11, 18, 0.88)';
  ctx.fillRect(wbx, wby, 96, 48);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(wbx, wby, 96, 48);
  // Wind arrow
  ctx.save();
  ctx.translate(wbx + 22, wby + 24);
  ctx.rotate(((wx.windDirectionDeg + 180) * Math.PI) / 180);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 12);
  ctx.moveTo(-5, 6);
  ctx.lineTo(0, 12);
  ctx.lineTo(5, 6);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(wx.windDirectionDeg)}°`, wbx + 90, wby + 20);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`${Math.round(wx.effectiveWindKts)}KT`, wbx + 90, wby + 38);

  // Bottom Status Boxes above softkey bar: OAT (Left) + XPDR & LCL Time (Right)
  const statY = h - softH - 30;
  ctx.fillStyle = '#070b12';
  ctx.fillRect(16, statY, 134, 28);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(16, statY, 134, 28);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('OAT', 24, statY + 18);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${wx.temperatureC.toFixed(0)}°C`, 142, statY + 18);

  // Right XPDR + LCL box
  ctx.fillStyle = '#070b12';
  ctx.fillRect(w - 318, statY, 302, 28);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(w - 318, statY, 302, 28);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText('XPDR', w - 310, statY + 18);
  ctx.fillStyle = '#22c55e';
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillText('1200 ALT', w - 266, statY + 18);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillText('LCL', w - 154, statY + 18);
  const clockSec = (67330 + Math.floor(Math.max(0, state.simTimeSec))) % 86400;
  const clkH = String(Math.floor(clockSec / 3600)).padStart(2, '0');
  const clkM = String(Math.floor((clockSec % 3600) / 60)).padStart(2, '0');
  const clkS = String(clockSec % 60).padStart(2, '0');
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${clkH}:${clkM}:${clkS}`, w - 122, statY + 18);

  // CAS Annunciator Alerts Panel (Right Lower)
  if (av.annunciators.length > 0) {
    const annW = 248;
    const annX = w - annW - 16;
    const annH = Math.min(4, av.annunciators.length) * 28 + 14;
    const annTop = statY - annH - 8;
    ctx.fillStyle = 'rgba(6, 9, 15, 0.92)';
    ctx.fillRect(annX, annTop, annW, annH);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(annX, annTop, annW, annH);

    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    let ay = annTop + 8;
    for (const ann of av.annunciators.slice(0, 4)) {
      ctx.fillStyle =
        ann.level === 'WARNING'
          ? '#dc2626'
          : ann.level === 'CAUTION'
            ? '#eab308'
            : '#0284c7';
      ctx.fillRect(annX + 6, ay, annW - 12, 22);
      ctx.fillStyle = ann.level === 'CAUTION' ? '#000000' : '#ffffff';
      ctx.fillText(ann.text, annX + 14, ay + 16);
      ay += 28;
    }
  }

  // 12-Softkey Bottom Bar
  drawSoftkeyBar(
    ctx,
    w,
    h,
    ['', 'INSET', '', 'PFD', 'OBS', 'CDI', 'DME', 'XPDR', 'IDENT', 'TMR/REF', 'NRST', 'ALERTS'],
    -1,
    av.annunciators.length > 0 ? 11 : -1
  );
}

/**
 * Renders a photorealistic 1024x768 Garmin G1000 NAV III Multi-Function Display (MFD)
 * with authentic left EIS engine column + topographic moving map / lean / system pages.
 */
export function drawG1000Mfd(ctx: CanvasRenderingContext2D, state: AircraftState): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  if (!state.avionics.mfdPowered) {
    const offGrad = ctx.createLinearGradient(0, 0, w, h);
    offGrad.addColorStop(0, '#090d14');
    offGrad.addColorStop(0.5, '#05070b');
    offGrad.addColorStop(1, '#080b10');
    ctx.fillStyle = offGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a3648';
    ctx.font = `600 22px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('GDU 1040 MFD — UNPOWERED (AVIONICS BUS 2)', w / 2, h / 2);
    return;
  }

  const eng = state.engine;
  const fuel = state.fuel;
  const el = state.electrical;
  const av = state.avionics;
  const wx = state.weather;

  const headerH = 66;
  const softH = 34;
  const eisW = 248;

  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, w, h);

  // =========================================================================
  // 1. TOP MFD NAVIGATION DATA BAR
  // =========================================================================
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, w, headerH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(w, headerH);
  ctx.stroke();

  const navFields: [string, string, string][] = [
    ['GS', `${Math.round(av.indicatedAirspeedKts)}KT`, '#e879f9'],
    ['DTK', '314°', '#e879f9'],
    ['TRK', '270°', '#e879f9'],
    ['DIS', '12.4NM', '#e879f9'],
    ['ETE', '00:08', '#e879f9'],
    ['ENDUR', fuel.totalUsableGal > 0.5 ? '04:35' : '00:00', '#38bdf8'],
  ];
  const fw = w / navFields.length;
  navFields.forEach(([lbl, val, col], idx) => {
    const fx = idx * fw;
    if (idx > 0) {
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(fx, 8);
      ctx.lineTo(fx, headerH - 8);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(lbl, fx + 14, 24);
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillStyle = col;
    ctx.fillText(val, fx + 14, 52);
  });

  // =========================================================================
  // 2. LEFT AUTHENTIC GARMIN EIS ENGINE INDICATION STRIP
  // =========================================================================
  ctx.fillStyle = '#090e17';
  ctx.fillRect(0, headerH, eisW, h - headerH - softH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(eisW, headerH);
  ctx.lineTo(eisW, h - softH);
  ctx.stroke();

  // 2A. Circular RPM Tachometer Gauge
  const tcx = eisW / 2;
  const tcy = headerH + 86;
  const tr = 68;
  const startA = Math.PI * 0.78;
  const sweepA = Math.PI * 1.44;

  // Dial track background
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr, startA, startA + sweepA);
  ctx.stroke();

  // Green operating arc (2100..2700 RPM)
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr, startA + sweepA * (2100 / 3000), startA + sweepA * (2700 / 3000));
  ctx.stroke();

  // Red overspeed arc (2700..3000 RPM)
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(tcx, tcy, tr, startA + sweepA * (2700 / 3000), startA + sweepA);
  ctx.stroke();

  // Radial white ticks & numbers (0, 5, 10, 15, 20, 25, 30)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let rpmMark = 0; rpmMark <= 3000; rpmMark += 250) {
    const a = startA + sweepA * (rpmMark / 3000);
    const major = rpmMark % 500 === 0;
    ctx.strokeStyle = rpmMark === 2700 ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tcx + Math.cos(a) * (tr - (major ? 14 : 9)), tcy + Math.sin(a) * (tr - (major ? 14 : 9)));
    ctx.lineTo(tcx + Math.cos(a) * (tr + 4), tcy + Math.sin(a) * (tr + 4));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.fillText(
        `${rpmMark / 100}`,
        tcx + Math.cos(a) * (tr - 25),
        tcy + Math.sin(a) * (tr - 25)
      );
    }
  }

  // White tapered RPM pointer needle
  const rpmNorm = Math.max(0, Math.min(1, eng.rpm / 3000));
  const nAng = startA + sweepA * rpmNorm;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(tcx, tcy);
  ctx.lineTo(tcx + Math.cos(nAng) * (tr - 6), tcy + Math.sin(nAng) * (tr - 6));
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(tcx, tcy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Digital RPM Box
  ctx.fillStyle = '#04060a';
  ctx.fillRect(tcx - 42, tcy + 24, 84, 30);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tcx - 42, tcy + 24, 84, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText(`${Math.round(eng.rpm)}`, tcx, tcy + 40);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 11px ${FONT_SANS}`;
  ctx.fillText('RPM', tcx, tcy - 18);

  // 2B. Authentic Garmin Linear Track Gauges with Colored Bands + White Sliding Triangle Pointer
  const drawGarminBar = (
    y: number,
    label: string,
    valStr: string,
    norm: number,
    bands: readonly [number, number, string][]
  ) => {
    const bx = 14;
    const bw = eisW - 28;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillText(label, bx, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillText(valStr, bx + bw, y);

    const trackY = y + 9;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, trackY, bw, 7);
    for (const [b0, b1, col] of bands) {
      ctx.fillStyle = col;
      ctx.fillRect(bx + b0 * bw, trackY, (b1 - b0) * bw, 7);
    }
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, trackY - 2);
    ctx.lineTo(bx, trackY + 9);
    ctx.moveTo(bx + bw, trackY - 2);
    ctx.lineTo(bx + bw, trackY + 9);
    ctx.stroke();

    // Crisp white downward triangle pointer
    const px = bx + Math.max(0, Math.min(1, norm)) * bw;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px, trackY + 4);
    ctx.lineTo(px - 6, trackY - 7);
    ctx.lineTo(px + 6, trackY - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  const barStart = headerH + 174;
  drawGarminBar(barStart, 'FFLOW GPH', eng.fuelFlowGph.toFixed(1), eng.fuelFlowGph / 15, [
    [0.08, 0.78, '#22c55e'],
  ]);
  drawGarminBar(
    barStart + 50,
    'OIL PRESS',
    `${eng.oilPressurePsi.toFixed(0)} PSI`,
    eng.oilPressurePsi / 115,
    [
      [0.0, 0.17, '#ef4444'],
      [0.17, 0.43, '#eab308'],
      [0.43, 0.78, '#22c55e'],
      [0.88, 1.0, '#ef4444'],
    ]
  );
  drawGarminBar(
    barStart + 100,
    'OIL TEMP',
    `${eng.oilTempF.toFixed(0)} °F`,
    (eng.oilTempF - 60) / 195,
    [
      [0.2, 0.85, '#22c55e'],
      [0.92, 1.0, '#ef4444'],
    ]
  );
  drawGarminBar(
    barStart + 150,
    'EGT °F',
    `${Math.round(eng.egtAvgF)}`,
    eng.egtAvgF / 1700,
    [[0.4, 0.9, '#38bdf8']]
  );
  drawGarminBar(
    barStart + 200,
    'VAC',
    eng.rpm > 350 ? '5.0' : '0.0',
    eng.rpm > 350 ? 0.65 : 0.02,
    [[0.52, 0.78, '#22c55e']]
  );

  // 2C. Dual L / R Opposing Fuel Quantity Gauge (exact G1000 C172S signature!)
  const fy = barStart + 252;
  const fbx = 14;
  const fbw = eisW - 28;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillText('FUEL QTY GAL', eisW / 2, fy);

  // Track + reserve red zone
  const fTrackY = fy + 18;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(fbx, fTrackY, fbw, 7);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(fbx, fTrackY, fbw * 0.14, 7);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(fbx + fbw * 0.14, fTrackY, fbw * 0.86, 7);

  // L pointer on top, R pointer on bottom
  const lPx = fbx + Math.max(0, Math.min(1, fuel.leftTankGal / 26.5)) * fbw;
  const rPx = fbx + Math.max(0, Math.min(1, fuel.rightTankGal / 26.5)) * fbw;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lPx, fTrackY);
  ctx.lineTo(lPx - 6, fTrackY - 10);
  ctx.lineTo(lPx + 6, fTrackY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(rPx, fTrackY + 7);
  ctx.lineTo(rPx - 6, fTrackY + 17);
  ctx.lineTo(rPx + 6, fTrackY + 17);
  ctx.closePath();
  ctx.fill();

  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'left';
  ctx.fillText(`L ${fuel.leftTankGal.toFixed(1)}`, fbx, fy + 48);
  ctx.textAlign = 'right';
  ctx.fillText(`R ${fuel.rightTankGal.toFixed(1)}`, fbx + fbw, fy + 48);

  // 2D. Bottom Electrical Bus Volts & Amps Table
  const ey = h - softH - 88;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(10, ey - 10);
  ctx.lineTo(eisW - 10, ey - 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.fillText('M BUS   E BUS', eisW / 2, ey + 4);
  ctx.font = `700 16px ${FONT_MONO}`;
  ctx.fillStyle = el.mainBusVolts < 24 ? '#eab308' : '#22c55e';
  ctx.textAlign = 'right';
  ctx.fillText(`${el.mainBusVolts.toFixed(1)}V`, eisW / 2 - 10, ey + 24);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'left';
  ctx.fillText(`${el.essentialBusVolts.toFixed(1)}V`, eisW / 2 + 10, ey + 24);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.fillText('M BATT  S BATT', eisW / 2, ey + 48);
  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = el.batteryAmps < 0 ? '#eab308' : '#22c55e';
  ctx.textAlign = 'right';
  ctx.fillText(`${el.batteryAmps >= 0 ? '+' : ''}${el.batteryAmps.toFixed(0)}A`, eisW / 2 - 10, ey + 68);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.fillText(`${el.alternatorAmps.toFixed(0)}A`, eisW / 2 + 10, ey + 68);

  // =========================================================================
  // 3. RIGHT MAIN MFD AREA (TOPO MOVING MAP / LEAN ASSIST / SYSTEM STATUS)
  // =========================================================================
  const mx = eisW + 2;
  const my = headerH + 2;
  const mw = w - mx;
  const mh = h - my - softH;

  if (av.eisPage === 'ENGINE') {
    // 3A. Photorealistic Garmin Topographic Moving Map + Lower 4-Cyl CHT/EGT Strip
    const mapH = mh - 124;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mw, mapH);
    ctx.clip();

    // Base green elevation terrain
    const topoGrad = ctx.createLinearGradient(mx, my, mx + mw, my + mapH);
    topoGrad.addColorStop(0, '#27482d');
    topoGrad.addColorStop(0.5, '#1e3924');
    topoGrad.addColorStop(1, '#3a4a2b');
    ctx.fillStyle = topoGrad;
    ctx.fillRect(mx, my, mw, mapH);

    // Coastal hills brown/olive contour bands (West side)
    ctx.fillStyle = '#4c4627';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 220, my);
    ctx.bezierCurveTo(mx + 180, my + 160, mx + 290, my + 300, mx + 210, my + mapH);
    ctx.lineTo(mx, my + mapH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#68522d';
    ctx.beginPath();
    ctx.moveTo(mx, my + 60);
    ctx.lineTo(mx + 110, my + 80);
    ctx.bezierCurveTo(mx + 140, my + 220, mx + 95, my + 340, mx + 125, my + mapH);
    ctx.lineTo(mx, my + mapH);
    ctx.closePath();
    ctx.fill();

    // San Francisco Bay blue water (East/Northeast)
    ctx.fillStyle = '#123764';
    ctx.beginPath();
    ctx.moveTo(mx + mw * 0.56, my);
    ctx.lineTo(mx + mw, my);
    ctx.lineTo(mx + mw, my + mapH);
    ctx.lineTo(mx + mw * 0.72, my + mapH);
    ctx.bezierCurveTo(
      mx + mw * 0.58,
      my + mapH * 0.68,
      mx + mw * 0.64,
      my + mapH * 0.34,
      mx + mw * 0.56,
      my
    );
    ctx.closePath();
    ctx.fill();

    // Major highway & shoreline detail
    ctx.strokeStyle = '#7c8ba1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx + mw * 0.34, my);
    ctx.quadraticCurveTo(mx + mw * 0.44, my + mapH * 0.5, mx + mw * 0.52, my + mapH);
    ctx.stroke();

    const mcx = mx + mw * 0.5;
    const mcy = my + mapH * 0.52;

    // Class D Dashed Blue Airspace Circle around KPAO & Class C Magenta Ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(mcx, mcy, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mcx + 150, mcy + 140, 140, 0, Math.PI * 2);
    ctx.stroke();

    // Outer 10 NM Garmin Compass Range Ring
    const ringR = 174;
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mcx, mcy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    for (let d = 0; d < 360; d += 15) {
      const a = ((d - 90) * Math.PI) / 180;
      const major = d % 45 === 0;
      ctx.beginPath();
      ctx.moveTo(mcx + Math.cos(a) * (ringR - (major ? 10 : 5)), mcy + Math.sin(a) * (ringR - (major ? 10 : 5)));
      ctx.lineTo(mcx + Math.cos(a) * ringR, mcy + Math.sin(a) * ringR);
      ctx.stroke();
    }

    // Active Magenta GPS Flight Plan Track (KPAO -> KSQL -> KHAF)
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(mcx, mcy);
    ctx.lineTo(mcx - 115, mcy - 122);
    ctx.lineTo(mcx - 210, mcy - 65);
    ctx.stroke();

    // Airport symbols & labels
    const airports: [number, number, string][] = [
      [mcx, mcy, 'KPAO'],
      [mcx - 115, mcy - 122, 'KSQL'],
      [mcx - 210, mcy - 65, 'KHAF'],
      [mcx + 112, mcy + 98, 'KNUQ'],
      [mcx + 215, mcy - 92, 'KHWD'],
    ];
    for (const [ax, ay, code] of airports) {
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(ax, ay, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#04060a';
      ctx.fillRect(ax + 10, ay - 9, 44, 17);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(code, ax + 14, ay + 4);
    }

    // Center White Aircraft Icon
    ctx.save();
    ctx.translate(mcx, mcy);
    ctx.rotate(-Math.PI / 2); // Heading 270° West
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(3, -4);
    ctx.lineTo(15, 2);
    ctx.lineTo(15, 6);
    ctx.lineTo(3, 3);
    ctx.lineTo(3, 12);
    ctx.lineTo(8, 15);
    ctx.lineTo(-8, 15);
    ctx.lineTo(-3, 12);
    ctx.lineTo(-3, 3);
    ctx.lineTo(-15, 6);
    ctx.lineTo(-15, 2);
    ctx.lineTo(-3, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Map scale & North-Up indicator box
    ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
    ctx.fillRect(mx + 12, my + 12, 86, 26);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(mx + 12, my + 12, 86, 26);
    ctx.fillStyle = '#38bdf8';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('10 NM', mx + 55, my + 30);

    ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
    ctx.fillRect(mx + mw - 122, my + 12, 110, 26);
    ctx.strokeRect(mx + mw - 122, my + 12, 110, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('NORTH UP', mx + mw - 67, my + 30);
    ctx.restore();

    // Compact Lower 4-Cylinder EGT/CHT Telemetry Strip beneath Moving Map
    const sy = my + mapH;
    ctx.fillStyle = '#0a101a';
    ctx.fillRect(mx, sy, mw, 124);
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(mx, sy);
    ctx.lineTo(w, sy);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('IO-360-L2A · CYLINDER EGT / CHT (°F)', mx + 16, sy + 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = eng.operatingState === 'RUNNING' ? '#22c55e' : '#eab308';
    ctx.fillText(
      `${eng.operatingState} · ${eng.horsepower.toFixed(0)} BHP · THR ${Math.round(state.controls.throttle * 100)}%`,
      w - 16,
      sy + 20
    );

    const colW = (mw - 32) / 4;
    eng.cylinders.forEach((cyl, idx) => {
      const cx = mx + 16 + idx * colW;
      const egtNorm = Math.max(0.05, Math.min(1, cyl.egtF / 1650));
      const chtNorm = Math.max(0.05, Math.min(1, cyl.chtF / 500));

      ctx.fillStyle = '#141e2e';
      ctx.fillRect(cx + 8, sy + 32, colW - 16, 78);
      ctx.strokeStyle = '#24344c';
      ctx.strokeRect(cx + 8, sy + 32, colW - 16, 78);

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + 22, sy + 90 - egtNorm * 44, 24, egtNorm * 44);
      ctx.fillStyle = cyl.chtF > 460 ? '#ef4444' : '#22c55e';
      ctx.fillRect(cx + 54, sy + 90 - chtNorm * 44, 24, chtNorm * 44);

      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(`CYL ${cyl.id}`, cx + 92, sy + 52);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`E ${Math.round(cyl.egtF)}°`, cx + 92, sy + 72);
      ctx.fillStyle = '#86efac';
      ctx.fillText(`C ${Math.round(cyl.chtF)}°`, cx + 92, sy + 92);
    });
  } else if (av.eisPage === 'LEAN') {
    // 3B. Garmin LEAN ASSIST Full-Screen 4-Cylinder EGT & CHT Analyzer
    const pad = 24;
    ctx.fillStyle = '#38bdf8';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('ENGINE LEAN ASSIST — LYCOMING IO-360-L2A', mx + pad, my + 34);

    const chartTop = my + 58;
    const chartH = 380;
    const chartW = mw - pad * 2;
    ctx.fillStyle = '#0c1421';
    ctx.fillRect(mx + pad, chartTop, chartW, chartH);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(mx + pad, chartTop, chartW, chartH);

    // Horizontal reference lines
    ctx.strokeStyle = '#1e293b';
    for (let g = 1; g <= 4; g++) {
      const gy = chartTop + (chartH / 5) * g;
      ctx.beginPath();
      ctx.moveTo(mx + pad, gy);
      ctx.lineTo(mx + pad + chartW, gy);
      ctx.stroke();
    }

    const colW = chartW / 4;
    eng.cylinders.forEach((cyl, idx) => {
      const bx = mx + pad + idx * colW + 44;
      const egtH = Math.max(8, Math.min(1, cyl.egtF / 1700) * (chartH - 80));
      const chtH = Math.max(8, Math.min(1, cyl.chtF / 520) * (chartH - 80));

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx, chartTop + chartH - 42 - egtH, 36, egtH);
      ctx.fillStyle = cyl.chtF > 460 ? '#ef4444' : '#22c55e';
      ctx.fillRect(bx + 46, chartTop + chartH - 42 - chtH, 36, chtH);

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(`CYL ${cyl.id}`, bx + 41, chartTop + chartH - 14);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillText(`${Math.round(cyl.egtF)}°`, bx + 18, chartTop + 26);
      ctx.fillStyle = '#86efac';
      ctx.fillText(`${Math.round(cyl.chtF)}°`, bx + 64, chartTop + 26);
    });

    // Lower summary strip
    const sy = chartTop + chartH + 22;
    ctx.fillStyle = '#0c1421';
    ctx.fillRect(mx + pad, sy, chartW, 148);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(mx + pad, sy, chartW, 148);

    ctx.textAlign = 'left';
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ENGINE STATUS:', mx + pad + 20, sy + 38);
    ctx.fillStyle = eng.operatingState === 'RUNNING' ? '#22c55e' : '#eab308';
    ctx.fillText(`${eng.operatingState} (${eng.horsepower.toFixed(0)} BHP)`, mx + pad + 185, sy + 38);

    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      `THROTTLE ${Math.round(state.controls.throttle * 100)}%   ·   MIXTURE ${Math.round(state.controls.mixture * 100)}%   ·   MAG ${state.controls.magneto}`,
      mx + pad + 20,
      sy + 82
    );
    ctx.fillStyle = state.weightBalance.result.inNormalEnvelope ? '#38bdf8' : '#ef4444';
    ctx.fillText(
      `GROSS WT ${state.weightBalance.result.totalWeightLbs.toFixed(0)} LB  ·  CG ${state.weightBalance.result.cgArmIn.toFixed(2)}"  ·  FUEL SEL ${fuel.selector}`,
      mx + pad + 20,
      sy + 122
    );
  } else {
    // 3C. Garmin SYSTEM Page (Electrical Buses, Fuel Calculator, Air Data)
    const pad = 24;
    ctx.fillStyle = '#38bdf8';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('SYSTEM STATUS — ELECTRICAL & AIR DATA', mx + pad, my + 34);

    ctx.fillStyle = '#0c1421';
    ctx.fillRect(mx + pad, my + 56, mw - pad * 2, mh - 86);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(mx + pad, my + 56, mw - pad * 2, mh - 86);

    const rows = [
      ['ESSENTIAL BUS', el.busPowered.ESSENTIAL ? 'ENERGIZED' : 'OFF', el.busPowered.ESSENTIAL],
      ['PRIMARY BUS 1', el.busPowered.PRIMARY_1 ? 'ENERGIZED' : 'OFF', el.busPowered.PRIMARY_1],
      ['PRIMARY BUS 2', el.busPowered.PRIMARY_2 ? 'ENERGIZED' : 'OFF', el.busPowered.PRIMARY_2],
      ['AVIONICS BUS 1', el.busPowered.AVIONICS_1 ? 'ENERGIZED' : 'OFF', el.busPowered.AVIONICS_1],
      ['AVIONICS BUS 2', el.busPowered.AVIONICS_2 ? 'ENERGIZED' : 'OFF', el.busPowered.AVIONICS_2],
      ['MAIN BATTERY CHARGE', `${Math.round(el.mainBatterySoc * 100)}%`, el.mainBatterySoc > 0.3],
      [
        'STANDBY BATTERY',
        `${el.standbyBatteryMode} (${Math.round(el.standbyBatterySoc * 100)}%)`,
        el.standbyBatteryMode !== 'OFF',
      ],
      ['TOTAL ELECTRICAL LOAD', `${el.totalLoadAmps.toFixed(1)} AMPS`, true],
      ['USABLE FUEL REMAINING', `${fuel.totalUsableGal.toFixed(1)} GAL (${fuel.totalWeightLbs.toFixed(0)} LB)`, fuel.fuelAvailable],
      ['OUTSIDE AIR / DENSITY ALT', `${wx.temperatureC.toFixed(0)}°C · ${wx.densityAltitudeFt} FT`, true],
    ] as const;

    ctx.font = `700 16px ${FONT_MONO}`;
    rows.forEach(([label, val, ok], idx) => {
      const ry = my + 98 + idx * 50;
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(label, mx + pad + 24, ry);
      ctx.fillStyle = ok ? '#22c55e' : '#ef4444';
      ctx.textAlign = 'right';
      ctx.fillText(val, w - pad - 24, ry);
      if (idx < rows.length - 1) {
        ctx.strokeStyle = '#182436';
        ctx.beginPath();
        ctx.moveTo(mx + pad + 18, ry + 18);
        ctx.lineTo(w - pad - 18, ry + 18);
        ctx.stroke();
      }
    });
  }

  // 12-Softkey MFD Bottom Bar
  const activeKey = av.eisPage === 'ENGINE' ? 0 : av.eisPage === 'LEAN' ? 1 : 2;
  drawSoftkeyBar(
    ctx,
    w,
    h,
    ['ENGINE', 'LEAN', 'SYSTEM', '', 'MAP', 'DCLTR', 'TRAFFIC', 'TOPO', 'TERRAIN', 'NEXRAD', 'CHKLIST', 'BACK'],
    activeKey
  );
}

export class CockpitG1000Textures {
  public readonly pfdCanvas: HTMLCanvasElement;
  public readonly mfdCanvas: HTMLCanvasElement;
  public readonly pfdTexture: THREE.CanvasTexture;
  public readonly mfdTexture: THREE.CanvasTexture;
  private readonly pfdCtx: CanvasRenderingContext2D;
  private readonly mfdCtx: CanvasRenderingContext2D;
  private accumSec = 0;

  constructor(maxAnisotropy: number) {
    this.pfdCanvas = document.createElement('canvas');
    this.pfdCanvas.width = 1024;
    this.pfdCanvas.height = 768;
    this.pfdCtx = this.pfdCanvas.getContext('2d')!;

    this.mfdCanvas = document.createElement('canvas');
    this.mfdCanvas.width = 1024;
    this.mfdCanvas.height = 768;
    this.mfdCtx = this.mfdCanvas.getContext('2d')!;

    this.pfdTexture = new THREE.CanvasTexture(this.pfdCanvas);
    this.pfdTexture.colorSpace = THREE.SRGBColorSpace;
    this.pfdTexture.anisotropy = maxAnisotropy;

    this.mfdTexture = new THREE.CanvasTexture(this.mfdCanvas);
    this.mfdTexture.colorSpace = THREE.SRGBColorSpace;
    this.mfdTexture.anisotropy = maxAnisotropy;
  }

  public update(state: AircraftState, dt: number, force = false): void {
    this.accumSec += dt;
    if (!force && this.accumSec < 0.12) return;
    this.accumSec = 0;

    drawG1000Pfd(this.pfdCtx, state);
    drawG1000Mfd(this.mfdCtx, state);
    this.pfdTexture.needsUpdate = true;
    this.mfdTexture.needsUpdate = true;
  }

  public dispose(): void {
    this.pfdTexture.dispose();
    this.mfdTexture.dispose();
  }
}
