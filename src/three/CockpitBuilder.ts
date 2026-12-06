import * as THREE from 'three';
import { AircraftState } from '../core/AircraftState';
import {
  CircuitBreakerId,
  ELECTRICAL_SPECS,
  SubsystemVisibilityKey,
} from '../core/c172sSpecs';
import { SimulationEngine } from '../core/SimulationEngine';
import { createContouredHullPatch, LoftStation } from './aircraftGeometry';
import { CockpitG1000Textures } from './G1000CanvasRenderer';
import { ProceduralTextureSet } from './proceduralTextures';

export type CockpitTargetRegistrar = (
  mesh: THREE.Object3D,
  label: string,
  hint: string,
  onClick: () => void,
  subsystem: SubsystemVisibilityKey
) => void;

export interface DetailedCockpitHandle {
  group: THREE.Group;
  updateFromState: (state: AircraftState) => void;
  dispose: () => void;
}

/**
 * High-polygon procedural Cessna 172S Skyhawk NAV III Cockpit Assembly.
 * Features:
 * - Sculpted curved padded leather glareshield + overhead wet magnetic whiskey compass
 * - Dual authentic Garmin GDU 1040 (PFD & MFD) beveled bezels with live 1024x768 HD LCDs,
 *   12 physical softkeys each, knurled dual-concentric knobs, 4-way range joystick, FMS keypads
 * - Center vertical Garmin GMA 1347 Audio Panel with 3D tactile buttons & red DISPLAY BACKUP
 * - 3 machined-bezel Standby Analog Backup Gauges (ASI, Artificial Horizon, Altimeter)
 * - Swept ergonomic Cessna ram's-horn control yokes with PTT trigger & pleated firewall boots
 * - Sculpted center pedestal with knurled pitch trim wheel, vernier throttle/mixture, flap lever,
 *   fuel shutoff, and floor fuel selector valve
 * - Split red/white rocker switches, chrome magneto ignition key, aviation toggle switches,
 *   and 10 three-part push-pull circuit breakers with visible white trip sleeves
 * - Contoured stitched leather bucket seats, headrests, seatbelts, floor tracks, articulated
 *   rudder/toe-brake pedals, loop-pile cabin carpet, sidewall armrests, sun visors & dome console
 */
export function buildDetailedCockpit(
  sim: SimulationEngine,
  textures: ProceduralTextureSet,
  g1000Textures: CockpitG1000Textures,
  onPlayClick: () => void,
  registerTarget: CockpitTargetRegistrar,
  hullStations: LoftStation[]
): DetailedCockpitHandle {
  const group = new THREE.Group();
  group.name = 'C172S_DetailedCockpit';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // =========================================================================
  // 1. HIGH-DEFINITION COCKPIT PBR MATERIALS
  // =========================================================================
  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherAlbedo,
      bumpMap: textures.leatherBump,
      bumpScale: 0.008,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.55,
    })
  );

  const leatherDarkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x202329,
      bumpMap: textures.leatherBump,
      bumpScale: 0.006,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.45,
    })
  );

  const panelCoatMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.panelCoatAlbedo,
      bumpMap: textures.panelCoatBump,
      bumpScale: 0.0045,
      roughness: 0.54,
      metalness: 0.28,
      envMapIntensity: 0.75,
    })
  );

  const garminBezelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16191f,
      bumpMap: textures.panelCoatBump,
      bumpScale: 0.002,
      roughness: 0.44,
      metalness: 0.34,
      envMapIntensity: 0.85,
    })
  );

  const anodizedBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x121418,
      roughness: 0.36,
      metalness: 0.55,
      envMapIntensity: 0.95,
    })
  );

  const rubberGripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      bumpMap: textures.leatherBump,
      bumpScale: 0.0035,
      roughness: 0.84,
      metalness: 0.05,
      envMapIntensity: 0.35,
    })
  );

  const carpetMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.carpetAlbedo,
      bumpMap: textures.carpetBump,
      bumpScale: 0.012,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.22,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6eaf0,
      roughness: 0.16,
      metalness: 0.94,
      bumpMap: textures.brushedMetalBump,
      bumpScale: 0.001,
      envMapIntensity: 1.35,
    })
  );

  const brushedAlumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb2bac6,
      roughness: 0.34,
      metalness: 0.82,
      bumpMap: textures.brushedMetalBump,
      bumpScale: 0.002,
      envMapIntensity: 1.1,
    })
  );

  const headlinerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6d1c6,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.3,
    })
  );

  const redControlMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd82026,
      roughness: 0.32,
      metalness: 0.14,
      envMapIntensity: 0.75,
    })
  );

  const whiteSwitchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xebeef2,
      roughness: 0.36,
      metalness: 0.08,
      envMapIntensity: 0.65,
    })
  );

  const buttonKeyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262b33,
      roughness: 0.42,
      metalness: 0.2,
      envMapIntensity: 0.6,
    })
  );

  const pipEmissiveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
    })
  );

  const ledGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );

  const domeGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdce8f5,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    })
  );

  const visorTintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161b22,
      transparent: true,
      opacity: 0.56,
      roughness: 0.12,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );

  const seatbeltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2228,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  // =========================================================================
  // 2. CABIN FLOOR CARPET, MOLDED FOOTWELLS, FIREWALL & SIDEWALL INTERIOR TRIM
  // =========================================================================
  const floorShape = new THREE.Shape();
  floorShape.moveTo(-0.46, -1.48);
  floorShape.lineTo(0.46, -1.48);
  floorShape.lineTo(0.53, -1.05);
  floorShape.lineTo(0.53, 0.48);
  floorShape.lineTo(-0.53, 0.48);
  floorShape.lineTo(-0.53, -1.05);
  floorShape.closePath();

  const floorCarpetGeo = trackGeo(
    new THREE.ExtrudeGeometry(floorShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  floorCarpetGeo.rotateX(Math.PI / 2);
  // Placed cleanly above the curved outer white fuselage belly skin so zero exterior white bleeds inside
  const floorCarpet = new THREE.Mesh(floorCarpetGeo, carpetMat);
  floorCarpet.position.set(0, 1.028, 0);
  floorCarpet.receiveShadow = true;
  group.add(floorCarpet);

  // Dark Carpeted Forward Firewall Bulkhead & Lower Footwell Footboard (strictly inside nose loft)
  const firewallBulkhead = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.98, 0.50, 0.03)),
    carpetMat
  );
  firewallBulkhead.position.set(0, 1.24, -1.48);
  group.add(firewallBulkhead);

  // Sculpted Center Cabin Tunnel (runs along centerline from pedestal back between seats)
  const tunnelProfile = new THREE.Shape();
  tunnelProfile.moveTo(-0.088, 0);
  tunnelProfile.lineTo(-0.07, 0.048);
  tunnelProfile.quadraticCurveTo(0, 0.058, 0.07, 0.048);
  tunnelProfile.lineTo(0.088, 0);
  tunnelProfile.closePath();
  const tunnelGeo = trackGeo(
    new THREE.ExtrudeGeometry(tunnelProfile, {
      depth: 1.60,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    })
  );
  const tunnelMesh = new THREE.Mesh(tunnelGeo, carpetMat);
  tunnelMesh.position.set(0, 1.022, -1.16);
  group.add(tunnelMesh);

  // Rubber Heel Wear Pads under Pilot & Co-Pilot Pedals
  const heelPadGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.006, 0.24));
  for (const hx of [-0.285, 0.285]) {
    const pad = new THREE.Mesh(heelPadGeo, rubberGripMat);
    pad.position.set(hx, 1.032, -1.34);
    group.add(pad);
  }

  // Contoured Interior Sidewall Trim Panels matching exact hullStations (zero gaps in open-door views)
  const makeSideRange = (side: -1 | 1, a: number, b: number): [number, number] => {
    const t0 = side === 1 ? a : Math.PI - a;
    const t1 = side === 1 ? b : Math.PI - b;
    return t0 < t1 ? [t0, t1] : [t1, t0];
  };

  const armrestGeo = trackGeo(new THREE.CapsuleGeometry(0.022, 0.30, 8, 12));
  armrestGeo.rotateX(Math.PI / 2);
  const pullHandleGeo = trackGeo(new THREE.TorusGeometry(0.028, 0.006, 8, 16, Math.PI));
  const ventBezelGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.018, 18));
  const ventNozzleGeo = trackGeo(new THREE.SphereGeometry(0.017, 14, 10));

  for (const side of [-1, 1] as const) {
    // Forward contoured footwell & cheek interior liner (z=-1.45..-1.03)
    const [fc0, fc1] = makeSideRange(side, -0.44, 0.40);
    const fwdTrimGeo = trackGeo(
      createContouredHullPatch(hullStations, -1.45, -1.03, fc0, fc1, {
        zSteps: 8,
        thetaSteps: 10,
        radialOffset: -0.044,
        thickness: 0.014,
      })
    );
    group.add(new THREE.Mesh(fwdTrimGeo, leatherDarkTrimMat));

    // Contoured lower door-sill kick trim (z=-1.03..+0.04, stays cleanly below door opening)
    const [sl0, sl1] = makeSideRange(side, -0.46, -0.24);
    const sillTrimGeo = trackGeo(
      createContouredHullPatch(hullStations, -1.03, 0.04, sl0, sl1, {
        zSteps: 10,
        thetaSteps: 6,
        radialOffset: -0.044,
        thickness: 0.014,
      })
    );
    group.add(new THREE.Mesh(sillTrimGeo, carpetMat));

    // Contoured B-Pillar interior liner (z=-0.05..+0.05, rises cleanly to cabin ceiling)
    const [bp0, bp1] = makeSideRange(side, -0.26, 0.78);
    const bTrimGeo = trackGeo(
      createContouredHullPatch(hullStations, -0.05, 0.05, bp0, bp1, {
        zSteps: 3,
        thetaSteps: 10,
        radialOffset: -0.046,
        thickness: 0.014,
      })
    );
    group.add(new THREE.Mesh(bTrimGeo, leatherDarkTrimMat));

    // Contoured aft cabin interior wall panel (z=+0.04..+0.56, seals smoothly beneath rear side window)
    const [aw0, aw1] = makeSideRange(side, -0.44, 0.21);
    const aftTrimGeo = trackGeo(
      createContouredHullPatch(hullStations, 0.04, 0.56, aw0, aw1, {
        zSteps: 10,
        thetaSteps: 10,
        radialOffset: -0.046,
        thickness: 0.014,
      })
    );
    group.add(new THREE.Mesh(aftTrimGeo, leatherDarkTrimMat));

    // Aft passenger armrest & assist handle mounted cleanly onto aft contoured sidewall
    const arm = new THREE.Mesh(armrestGeo, leatherMat);
    arm.position.set(side * 0.512, 1.24, 0.28);
    group.add(arm);

    const handle = new THREE.Mesh(pullHandleGeo, brushedAlumMat);
    handle.position.set(side * 0.514, 1.38, 0.0);
    handle.rotation.y = side * (Math.PI / 2);
    group.add(handle);

    // Forward kick-panel map pocket rail tucked neatly ahead of door frame
    const pocket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.020, 0.14, 0.34)),
      leatherMat
    );
    pocket.position.set(side * 0.515, 1.15, -1.23);
    group.add(pocket);

    // Upper A-pillar eyeball cabin air vent (tucked neatly inside glareshield shoulder)
    const vBez = new THREE.Mesh(ventBezelGeo, anodizedBlackMat);
    vBez.position.set(side * 0.468, 1.718, -1.16);
    vBez.rotation.set(0.35, 0, side * 0.52);
    group.add(vBez);

    const vNoz = new THREE.Mesh(ventNozzleGeo, chromeMat);
    vNoz.position.set(side * 0.462, 1.712, -1.155);
    group.add(vNoz);
  }

  // Overhead Cabin Dome Light Console, Speaker Grille & Tinted Folding Sun Visors
  const domeConsoleGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.42));
  const domeConsole = new THREE.Mesh(domeConsoleGeo, headlinerMat);
  domeConsole.position.set(0, 1.985, -0.76);
  group.add(domeConsole);

  const speakerRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.058, 0.012, 24)),
    anodizedBlackMat
  );
  speakerRing.position.set(0, 1.968, -0.84);
  group.add(speakerRing);

  const domeLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd799,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  const domeLens = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.012, 18)),
    domeLensMat
  );
  domeLens.position.set(0, 1.968, -0.66);
  group.add(domeLens);

  // Dual Tinted Aviation Sun Visors on Polished Chrome Pivots
  const visorGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.095, 0.005));
  const visorRodGeo = trackGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.36, 10));
  visorRodGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const vRod = new THREE.Mesh(visorRodGeo, chromeMat);
    vRod.position.set(side * 0.24, 1.955, -1.16);
    group.add(vRod);

    const visor = new THREE.Mesh(visorGeo, visorTintMat);
    visor.position.set(side * 0.24, 1.925, -1.14);
    visor.rotation.x = 0.52;
    group.add(visor);
  }

  // =========================================================================
  // 3. SCULPTED MAIN INSTRUMENT PANEL, GLARESHIELD BROW & WHISKEY COMPASS
  // =========================================================================
  const mainPanelShape = new THREE.Shape();
  mainPanelShape.moveTo(-0.535, 1.205);
  mainPanelShape.lineTo(0.535, 1.205);
  mainPanelShape.lineTo(0.545, 1.56);
  mainPanelShape.quadraticCurveTo(0.535, 1.71, 0.44, 1.725);
  mainPanelShape.quadraticCurveTo(0, 1.748, -0.44, 1.725);
  mainPanelShape.quadraticCurveTo(-0.535, 1.71, -0.545, 1.56);
  mainPanelShape.closePath();

  const mainPanelGeo = trackGeo(
    new THREE.ExtrudeGeometry(mainPanelShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
      curveSegments: 20,
    })
  );
  const mainPanel = new THREE.Mesh(mainPanelGeo, panelCoatMat);
  mainPanel.position.set(0, 0, -1.412);
  mainPanel.receiveShadow = true;
  group.add(mainPanel);

  // Subtle Lower Knee Bolster Lip under Main Panel
  const lowerLipGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.036, 0.042));
  const lowerLip = new THREE.Mesh(lowerLipGeo, leatherDarkTrimMat);
  lowerLip.position.set(0, 1.202, -1.318);
  group.add(lowerLip);

  // Sculpted Curved Padded Leather Glareshield Brow (overhangs G1000 screens)
  const glareShape = new THREE.Shape();
  glareShape.moveTo(-0.555, 1.66);
  glareShape.quadraticCurveTo(-0.52, 1.735, -0.43, 1.748);
  glareShape.quadraticCurveTo(0, 1.782, 0.43, 1.748);
  glareShape.quadraticCurveTo(0.52, 1.735, 0.555, 1.66);
  glareShape.lineTo(0.535, 1.655);
  glareShape.quadraticCurveTo(0.495, 1.705, 0.41, 1.716);
  glareShape.quadraticCurveTo(0, 1.742, -0.41, 1.716);
  glareShape.quadraticCurveTo(-0.495, 1.705, -0.535, 1.655);
  glareShape.closePath();

  const glareGeo = trackGeo(
    new THREE.ExtrudeGeometry(glareShape, {
      depth: 0.285,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 4,
      curveSegments: 24,
    })
  );
  const glareshield = new THREE.Mesh(glareGeo, leatherMat);
  glareshield.position.set(0, 0, -1.475);
  glareshield.castShadow = true;
  glareshield.receiveShadow = true;
  group.add(glareshield);

  // Twin Glareshield Defroster Louvers
  const louverGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.008, 0.045));
  for (const lx of [-0.24, 0.24]) {
    const louver = new THREE.Mesh(louverGeo, anodizedBlackMat);
    louver.position.set(lx, 1.762, -1.36);
    louver.rotation.z = lx < 0 ? 0.045 : -0.045;
    group.add(louver);
  }

  // Wet Magnetic Whiskey Compass mounted above center glareshield
  const compassGroup = new THREE.Group();
  compassGroup.position.set(0, 1.835, -1.265);
  group.add(compassGroup);

  const compassStalk = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0065, 0.009, 0.072, 12)),
    anodizedBlackMat
  );
  compassStalk.position.set(0, -0.055, -0.012);
  compassStalk.rotation.x = 0.22;
  compassGroup.add(compassStalk);

  const compassBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.012, 16)),
    anodizedBlackMat
  );
  compassBase.position.set(0, -0.088, -0.022);
  compassGroup.add(compassBase);

  const compassBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.034, 0.056, 22)),
    anodizedBlackMat
  );
  compassGroup.add(compassBody);

  const compassCardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.compassCardMap,
      roughness: 0.35,
      metalness: 0.08,
    })
  );
  const compassCard = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.028, 28, 1, true)),
    compassCardMat
  );
  compassCard.position.set(0, 0.002, 0.011);
  compassCard.rotation.y = Math.PI * 0.5;
  compassGroup.add(compassCard);

  const compassWindow = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 20, 1, true, -0.75, 1.5)),
    domeGlassMat
  );
  compassWindow.position.set(0, 0.002, 0.012);
  compassGroup.add(compassWindow);

  // White vertical lubber line inside compass glass
  const lubberLine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.0018, 0.028, 0.0018)),
    whiteSwitchMat
  );
  lubberLine.position.set(0, 0.002, 0.038);
  compassGroup.add(lubberLine);

  // =========================================================================
  // 4. DUAL AUTHENTIC GARMIN GDU 1040 (PFD & MFD) + GMA 1347 AUDIO PANEL
  // =========================================================================
  const bezelZ = -1.312;
  const bezelCenterY = 1.515;

  // Helper: Knurled Dual-Concentric Garmin Rotary Knob
  const outerKnobGeo = trackGeo(new THREE.CylinderGeometry(0.0115, 0.0125, 0.014, 18));
  outerKnobGeo.rotateX(Math.PI / 2);
  const innerKnobGeo = trackGeo(new THREE.CylinderGeometry(0.0068, 0.0076, 0.021, 16));
  innerKnobGeo.rotateX(Math.PI / 2);
  const singleKnobGeo = trackGeo(new THREE.CylinderGeometry(0.0092, 0.0102, 0.016, 16));
  singleKnobGeo.rotateX(Math.PI / 2);
  const knobCapRingGeo = trackGeo(new THREE.TorusGeometry(0.0055, 0.0011, 8, 16));
  const softkeyGeo = trackGeo(new THREE.BoxGeometry(0.020, 0.010, 0.009));
  const fmsKeyGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.010, 0.008));
  const pipGeo = trackGeo(new THREE.BoxGeometry(0.0065, 0.002, 0.002));
  const sdSlotGeo = trackGeo(new THREE.BoxGeometry(0.005, 0.026, 0.004));

  const buildDualConcentricKnob = (parent: THREE.Group, x: number, y: number, z: number) => {
    const outer = new THREE.Mesh(outerKnobGeo, rubberGripMat);
    outer.position.set(x, y, z + 0.007);
    parent.add(outer);

    const inner = new THREE.Mesh(innerKnobGeo, anodizedBlackMat);
    inner.position.set(x, y, z + 0.012);
    parent.add(inner);

    const ring = new THREE.Mesh(knobCapRingGeo, brushedAlumMat);
    ring.position.set(x, y, z + 0.023);
    parent.add(ring);
  };

  const buildSingleKnob = (parent: THREE.Group, x: number, y: number, z: number, flare = false) => {
    const knob = new THREE.Mesh(singleKnobGeo, rubberGripMat);
    knob.position.set(x, y, z + 0.008);
    if (flare) {
      knob.scale.set(1.05, 1.05, 1.25);
    }
    parent.add(knob);
    const ring = new THREE.Mesh(knobCapRingGeo, brushedAlumMat);
    ring.position.set(x, y, z + (flare ? 0.0185 : 0.0165));
    parent.add(ring);
  };

  // Sculpted GDU 1040 Bezel Frame with Recessed Screen Opening
  const makeGduBezelGeometry = (): THREE.ExtrudeGeometry => {
    const w = 0.220; // half-width -> 0.440 total
    const h = 0.1525; // half-height -> 0.305 total
    const r = 0.012;
    const shape = new THREE.Shape();
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);

    // Cutout aperture for recessed 4:3 LCD screen (0.336 x 0.252, slightly shifted up for bottom softkeys)
    const sw = 0.168;
    const shTop = 0.134;
    const shBot = -0.118;
    const hole = new THREE.Path();
    hole.moveTo(-sw, shBot);
    hole.lineTo(-sw, shTop);
    hole.lineTo(sw, shTop);
    hole.lineTo(sw, shBot);
    hole.closePath();
    shape.holes.push(hole);

    return trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.0035,
        bevelSize: 0.003,
        bevelSegments: 2,
        curveSegments: 10,
      })
    );
  };

  const gduBezelGeo = makeGduBezelGeometry();
  const gduScreenGeo = trackGeo(new THREE.PlaneGeometry(0.336, 0.252));
  const gduGlassGeo = trackGeo(new THREE.PlaneGeometry(0.336, 0.252));

  const pfdScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: g1000Textures.pfdTexture,
      color: 0xeff4fa,
    })
  );
  const mfdScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: g1000Textures.mfdTexture,
      color: 0xeff4fa,
    })
  );

  const buildGduUnit = (
    cx: number,
    screenMat: THREE.MeshBasicMaterial,
    isPfd: boolean
  ): THREE.Mesh => {
    const unit = new THREE.Group();
    unit.position.set(cx, bezelCenterY, bezelZ);
    group.add(unit);

    // Molded Outer Bezel Frame
    const bezel = new THREE.Mesh(gduBezelGeo, garminBezelMat);
    unit.add(bezel);

    // Recessed Live 1024x768 HD LCD Screen
    const screen = new THREE.Mesh(gduScreenGeo, screenMat);
    screen.position.set(0, 0.008, 0.0075);
    unit.add(screen);

    // Subtle Anti-Reflective Glass Coat right in front of screen recess
    const glass = new THREE.Mesh(gduGlassGeo, domeGlassMat);
    glass.position.set(0, 0.008, 0.0115);
    unit.add(glass);

    // Top subtle metallic GARMIN nameplate bar
    const badge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.056, 0.006, 0.003)),
      brushedAlumMat
    );
    badge.position.set(0, 0.143, 0.016);
    unit.add(badge);

    // 12 Physical Bottom Softkeys aligned with the 12 LCD softkey labels
    const softkeyInst = new THREE.InstancedMesh(softkeyGeo, buttonKeyMat, 12);
    const pipInst = new THREE.InstancedMesh(pipGeo, pipEmissiveMat, 12);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const sx = -0.154 + i * (0.308 / 11);
      dummy.position.set(sx, -0.135, 0.017);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      softkeyInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sx, -0.129, 0.021);
      dummy.updateMatrix();
      pipInst.setMatrixAt(i, dummy.matrix);
    }
    softkeyInst.instanceMatrix.needsUpdate = true;
    pipInst.instanceMatrix.needsUpdate = true;
    unit.add(softkeyInst, pipInst);

    // Left Column Controls: NAV VOL, NAV Dual Knob, AP/Key Column, HDG, ALT Dual Knob
    const leftX = -0.194;
    buildSingleKnob(unit, leftX, 0.118, 0.016);
    buildDualConcentricKnob(unit, leftX, 0.064, 0.016);

    // Frequency swap button & vertical AP buttons (6 rows of 2 on PFD, aux column on MFD)
    const leftKeyRows = isPfd ? 5 : 2;
    for (let r = 0; r < leftKeyRows; r++) {
      for (let c = 0; c < 2; c++) {
        const key = new THREE.Mesh(fmsKeyGeo, buttonKeyMat);
        key.scale.set(0.85, 0.85, 1);
        key.position.set(leftX - 0.009 + c * 0.018, 0.025 - r * 0.015, 0.0175);
        unit.add(key);
      }
    }

    buildSingleKnob(unit, leftX, -0.072, 0.016);
    buildDualConcentricKnob(unit, leftX, -0.118, 0.016);

    // Right Column Controls: COM VOL, COM Dual Knob, CRS/BARO, 4-Way RANGE Joystick, 6-Key FMS, FMS Dual Knob
    const rightX = 0.194;
    buildSingleKnob(unit, rightX, 0.118, 0.016);
    buildDualConcentricKnob(unit, rightX, 0.064, 0.016);
    buildDualConcentricKnob(unit, rightX, 0.012, 0.016);
    buildSingleKnob(unit, rightX, -0.034, 0.016, true); // 4-way RANGE pan/zoom joystick

    // 2x3 Garmin FMS Keypad (D->, MENU, FPL, PROC, CLR, ENT)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const key = new THREE.Mesh(fmsKeyGeo, buttonKeyMat);
        key.position.set(rightX - 0.010 + c * 0.020, -0.062 - r * 0.014, 0.0175);
        unit.add(key);
      }
    }
    buildDualConcentricKnob(unit, rightX, -0.122, 0.016);

    // Dual Vertical SD Card Slots on Right Outer Edge
    for (const sy of [0.092, -0.008]) {
      const slot = new THREE.Mesh(sdSlotGeo, anodizedBlackMat);
      slot.position.set(0.214, sy, 0.016);
      unit.add(slot);
    }

    return screen;
  };

  const pfdScreen = buildGduUnit(-0.282, pfdScreenMat, true);
  const mfdScreen = buildGduUnit(0.282, mfdScreenMat, false);

  registerTarget(
    pfdScreen,
    'Garmin G1000 PFD',
    'Inspect Avionics & Displays',
    () => {
      onPlayClick();
      sim.setActiveTab('SYSTEMS');
    },
    'cockpit'
  );
  registerTarget(
    mfdScreen,
    'Garmin G1000 MFD',
    'Cycle Engine / Lean / System page',
    () => {
      onPlayClick();
      const order = ['ENGINE', 'LEAN', 'SYSTEM'] as const;
      const idx = order.indexOf(sim.state.avionics.eisPage);
      sim.setEisPage(order[(idx + 1) % order.length]);
    },
    'cockpit'
  );

  // Center Vertical Garmin GMA 1347 Audio Panel (between PFD & MFD)
  const audioGroup = new THREE.Group();
  audioGroup.position.set(0, bezelCenterY, bezelZ);
  group.add(audioGroup);

  const audioFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.094, 0.305, 0.018)),
    garminBezelMat
  );
  audioFrame.position.set(0, 0, 0.007);
  audioGroup.add(audioFrame);

  const audioFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.audioPanelMap,
      emissiveMap: textures.audioPanelMap,
      emissive: new THREE.Color(0xdbeafe),
      emissiveIntensity: 0.30,
      roughness: 0.42,
      metalness: 0.15,
    })
  );
  const audioFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.086, 0.294)), audioFaceMat);
  audioFace.position.set(0, 0, 0.0166);
  audioGroup.add(audioFace);

  // 3D Tactile Audio Buttons + Glowing Green Active LEDs + Red DISPLAY BACKUP Button
  const audioBtnGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.011, 0.006));
  const audioLedGeo = trackGeo(new THREE.BoxGeometry(0.010, 0.003, 0.003));
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 2; col++) {
      const bx = -0.020 + col * 0.040;
      const by = 0.095 - row * 0.025;
      const btn = new THREE.Mesh(audioBtnGeo, buttonKeyMat);
      btn.position.set(bx, by, 0.0185);
      audioGroup.add(btn);

      if ((row === 0 && col === 0) || (row === 0 && col === 1) || (row === 3 && col === 0)) {
        const led = new THREE.Mesh(audioLedGeo, ledGreenMat);
        led.position.set(bx, by + 0.0085, 0.019);
        audioGroup.add(led);
      }
    }
  }

  // Dual Concentric Pilot/Co-Pilot Intercom Volume Knob
  buildDualConcentricKnob(audioGroup, 0, -0.082, 0.016);

  // Raised Red DISPLAY BACKUP Reversionary Mode Button
  const backupBtn = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.048, 0.018, 0.009)),
    redControlMat
  );
  backupBtn.position.set(0, -0.122, 0.019);
  audioGroup.add(backupBtn);

  registerTarget(
    audioFrame,
    'GMA 1347 Audio Panel',
    'Toggle Engine Audio',
    () => {
      onPlayClick();
      sim.updateSettings({ audioEnabled: !sim.state.settings.audioEnabled });
    },
    'cockpit'
  );

  // =========================================================================
  // 5. THREE STANDBY ANALOG BACKUP INSTRUMENTS (ASI, ARTIFICIAL HORIZON, ALT)
  // =========================================================================
  const standbyRowY = 1.298;
  const gaugeOuterGeo = trackGeo(new THREE.CylinderGeometry(0.0365, 0.0385, 0.018, 32));
  gaugeOuterGeo.rotateX(Math.PI / 2);
  const gaugeBezelRingGeo = trackGeo(new THREE.TorusGeometry(0.0355, 0.0042, 12, 32));
  const gaugeFaceGeo = trackGeo(new THREE.CircleGeometry(0.0325, 32));
  const gaugeGlassGeo = trackGeo(
    new THREE.SphereGeometry(0.0335, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.28)
  );
  gaugeGlassGeo.rotateX(Math.PI / 2);
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(0.0024, 0.0024, 0.003, 8));
  screwHeadGeo.rotateX(Math.PI / 2);

  const standbySpecs: Array<{
    x: number;
    label: string;
    tex: THREE.CanvasTexture;
    hasKnob?: 'right' | 'left';
    knobRed?: boolean;
  }> = [
    { x: -0.115, label: 'Standby Airspeed Indicator', tex: textures.standbyAsiMap },
    {
      x: 0.0,
      label: 'Standby Attitude Indicator',
      tex: textures.standbyAiMap,
      hasKnob: 'right',
      knobRed: true,
    },
    {
      x: 0.115,
      label: 'Standby Altimeter',
      tex: textures.standbyAltMap,
      hasKnob: 'left',
      knobRed: false,
    },
  ];

  standbySpecs.forEach((spec) => {
    const gGroup = new THREE.Group();
    gGroup.position.set(spec.x, standbyRowY, bezelZ);
    group.add(gGroup);

    const housing = new THREE.Mesh(gaugeOuterGeo, anodizedBlackMat);
    housing.position.set(0, 0, 0.005);
    gGroup.add(housing);

    const ring = new THREE.Mesh(gaugeBezelRingGeo, garminBezelMat);
    ring.position.set(0, 0, 0.0165);
    gGroup.add(ring);

    const dialMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: spec.tex,
        emissiveMap: spec.tex,
        emissive: new THREE.Color(0xfff1dc),
        emissiveIntensity: 0.42,
        roughness: 0.34,
        metalness: 0.04,
      })
    );
    // Positioned cleanly in front of housing front cap (0.005 + 0.009 = 0.014) inside bezel recess
    const dial = new THREE.Mesh(gaugeFaceGeo, dialMat);
    dial.position.set(0, 0, 0.0156);
    gGroup.add(dial);

    const glass = new THREE.Mesh(gaugeGlassGeo, domeGlassMat);
    glass.position.set(0, 0, -0.0135);
    gGroup.add(glass);

    // 4 Corner Mounting Screws
    for (const sx of [-0.032, 0.032]) {
      for (const sy of [-0.032, 0.032]) {
        const sc = new THREE.Mesh(screwHeadGeo, brushedAlumMat);
        sc.position.set(sx, sy, 0.007);
        gGroup.add(sc);
      }
    }

    if (spec.hasKnob) {
      const kx = spec.hasKnob === 'right' ? 0.029 : -0.029;
      const knob = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.0055, 0.006, 0.014, 14)).rotateX(Math.PI / 2),
        spec.knobRed ? redControlMat : anodizedBlackMat
      );
      knob.position.set(kx, -0.029, 0.019);
      gGroup.add(knob);
    }
  });

  // =========================================================================
  // 6. HIGH-POLYGON SCULPTED CESSNA RAM'S-HORN CONTROL YOKES
  // =========================================================================
  // Pleated rubber firewall dust boot via LatheGeometry
  const bootPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const z = t * 0.055;
    const wave = Math.sin(t * Math.PI * 6) * 0.0042;
    const r = 0.030 - t * 0.011 + wave;
    bootPts.push(new THREE.Vector2(Math.max(0.016, r), z));
  }
  const yokeBootGeo = trackGeo(new THREE.LatheGeometry(bootPts, 20));
  yokeBootGeo.rotateX(Math.PI / 2);

  const yokeShaftGeo = trackGeo(new THREE.CylinderGeometry(0.0145, 0.0145, 0.25, 18));
  yokeShaftGeo.rotateX(Math.PI / 2);

  // Sculpted Central Hub Boss
  const hubShape = new THREE.Shape();
  hubShape.moveTo(-0.044, -0.024);
  hubShape.lineTo(0.044, -0.024);
  hubShape.quadraticCurveTo(0.056, -0.024, 0.056, -0.010);
  hubShape.lineTo(0.046, 0.026);
  hubShape.quadraticCurveTo(0, 0.038, -0.046, 0.026);
  hubShape.lineTo(-0.056, -0.010);
  hubShape.quadraticCurveTo(-0.056, -0.024, -0.044, -0.024);
  const yokeHubGeo = trackGeo(
    new THREE.ExtrudeGeometry(hubShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    })
  );
  yokeHubGeo.translate(0, 0, -0.018);

  const yokeMedallionGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.005, 22));
  yokeMedallionGeo.rotateX(Math.PI / 2);

  // Continuous Ergonomic Ram's-Horn Swept Tube Curve (Left & Right Symmetrical)
  const makeHornTubeGeo = (side: -1 | 1): THREE.TubeGeometry => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.044, -0.008, 0.0),
      new THREE.Vector3(side * 0.108, -0.024, 0.006),
      new THREE.Vector3(side * 0.148, -0.006, 0.010),
      new THREE.Vector3(side * 0.156, 0.044, 0.014),
      new THREE.Vector3(side * 0.144, 0.098, 0.012),
      new THREE.Vector3(side * 0.128, 0.114, 0.008),
    ]);
    return trackGeo(new THREE.TubeGeometry(curve, 32, 0.0155, 16, false));
  };
  const leftHornGeo = makeHornTubeGeo(-1);
  const rightHornGeo = makeHornTubeGeo(1);
  const hornCapGeo = trackGeo(new THREE.SphereGeometry(0.0155, 14, 12));
  const pttBtnGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 12));

  const yokePivots: THREE.Group[] = [];
  for (const [idx, yx] of ([-0.285, 0.285] as const).entries()) {
    // Panel-mounted rubber boot
    const boot = new THREE.Mesh(yokeBootGeo, rubberGripMat);
    boot.position.set(yx, 1.225, -1.318);
    group.add(boot);

    // Moving Control Yoke Assembly
    const yokePivot = new THREE.Group();
    yokePivot.position.set(yx, 1.225, -1.155);
    group.add(yokePivot);

    const shaft = new THREE.Mesh(yokeShaftGeo, chromeMat);
    shaft.position.set(0, 0, -0.115);
    yokePivot.add(shaft);

    const hub = new THREE.Mesh(yokeHubGeo, rubberGripMat);
    yokePivot.add(hub);

    const med = new THREE.Mesh(yokeMedallionGeo, brushedAlumMat);
    med.position.set(0, 0.004, 0.025);
    yokePivot.add(med);

    const lh = new THREE.Mesh(leftHornGeo, rubberGripMat);
    const rh = new THREE.Mesh(rightHornGeo, rubberGripMat);
    yokePivot.add(lh, rh);

    for (const s of [-1, 1] as const) {
      const cap = new THREE.Mesh(hornCapGeo, rubberGripMat);
      cap.position.set(s * 0.128, 0.114, 0.008);
      yokePivot.add(cap);
    }

    // Pilot's Red Push-To-Talk (PTT) Switch + Electric Pitch Trim Switch on Left Horn
    if (idx === 0) {
      const ptt = new THREE.Mesh(pttBtnGeo, redControlMat);
      ptt.position.set(-0.128, 0.128, 0.008);
      yokePivot.add(ptt);
    }

    yokePivots.push(yokePivot);
  }

  // =========================================================================
  // 7. SCULPTED CENTER PEDESTAL: TRIM WHEEL, VERNIER THROTTLE/MIXTURE, FLAPS & FUEL VALVE
  // =========================================================================
  const pedProfile = new THREE.Shape();
  pedProfile.moveTo(0, 0); // bottom front (z = -1.33, y = 0.96)
  pedProfile.lineTo(0.28, 0); // bottom aft (z = -1.05, y = 0.96)
  pedProfile.lineTo(0.21, 0.16);
  pedProfile.quadraticCurveTo(0.15, 0.26, 0.06, 0.285);
  pedProfile.lineTo(0, 0.285);
  pedProfile.closePath();

  const pedestalGeo = trackGeo(
    new THREE.ExtrudeGeometry(pedProfile, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
    })
  );
  // Rotate so X-axis of shape goes along +Z (aft) and extrusion goes along X
  pedestalGeo.rotateY(-Math.PI / 2);
  pedestalGeo.translate(0.12, 0, 0);

  const pedestalMesh = new THREE.Mesh(pedestalGeo, panelCoatMat);
  pedestalMesh.position.set(0, 0.96, -1.33);
  pedestalMesh.receiveShadow = true;
  group.add(pedestalMesh);

  // Knurled Elevator Pitch Trim Wheel protruding from left side of pedestal
  const trimWheelGroup = new THREE.Group();
  trimWheelGroup.position.set(-0.072, 1.132, -1.168);
  group.add(trimWheelGroup);

  const trimDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.022, 28)).rotateZ(Math.PI / 2),
    rubberGripMat
  );
  trimWheelGroup.add(trimDrum);

  const trimNotchGeo = trackGeo(new THREE.BoxGeometry(0.023, 0.005, 0.006));
  const trimNotches = new THREE.InstancedMesh(trimNotchGeo, anodizedBlackMat, 20);
  const notchDummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    notchDummy.position.set(0, Math.sin(ang) * 0.056, Math.cos(ang) * 0.056);
    notchDummy.rotation.set(-ang, 0, 0);
    notchDummy.updateMatrix();
    trimNotches.setMatrixAt(i, notchDummy.matrix);
  }
  trimNotches.instanceMatrix.needsUpdate = true;
  trimWheelGroup.add(trimNotches);

  const trimMarker = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.005, 0.012, 0.012)),
    whiteSwitchMat
  );
  trimMarker.position.set(-0.054, 1.148, -1.115);
  group.add(trimMarker);

  // Vernier Throttle (Machined Black Barrel) & Vernier Mixture (Crimson Scalloped Knob)
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.016, 16)).rotateX(
    Math.PI / 2
  );
  const plungerShaftGeo = trackGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.14, 14)).rotateX(
    Math.PI / 2
  );

  for (const cx of [-0.024, 0.036]) {
    const collar = new THREE.Mesh(collarGeo, chromeMat);
    collar.position.set(cx, 1.208, -1.258);
    group.add(collar);
  }

  const throttleGroup = new THREE.Group();
  throttleGroup.position.set(-0.024, 1.208, -1.22);
  group.add(throttleGroup);

  const thShaft = new THREE.Mesh(plungerShaftGeo, chromeMat);
  thShaft.position.set(0, 0, -0.02);
  const thBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.019, 0.017, 0.032, 20)).rotateX(Math.PI / 2),
    anodizedBlackMat
  );
  thBarrel.position.set(0, 0, 0.058);
  const thCapRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.012, 0.0022, 8, 20)),
    brushedAlumMat
  );
  thCapRing.position.set(0, 0, 0.075);
  throttleGroup.add(thShaft, thBarrel, thCapRing);

  registerTarget(
    thBarrel,
    'Throttle Vernier',
    'Step +25%',
    () => {
      onPlayClick();
      const next =
        sim.state.controls.throttle >= 0.95 ? 0.1 : Math.min(1, sim.state.controls.throttle + 0.25);
      sim.setThrottle(next);
    },
    'cockpit'
  );

  const mixtureGroup = new THREE.Group();
  mixtureGroup.position.set(0.036, 1.208, -1.22);
  group.add(mixtureGroup);

  const mxShaft = new THREE.Mesh(plungerShaftGeo, chromeMat);
  mxShaft.position.set(0, 0, -0.02);
  const mxCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.015, 0.026, 18)).rotateX(Math.PI / 2),
    redControlMat
  );
  mxCore.position.set(0, 0, 0.058);
  const mxReleaseBtn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 14)).rotateX(Math.PI / 2),
    chromeMat
  );
  mxReleaseBtn.position.set(0, 0, 0.073);
  mixtureGroup.add(mxShaft, mxCore, mxReleaseBtn);

  // Scalloped tactile ribs around the crimson aviation mixture knob
  const mxLobeGeo = trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.024, 8)).rotateX(
    Math.PI / 2
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lobe = new THREE.Mesh(mxLobeGeo, redControlMat);
    lobe.position.set(Math.cos(a) * 0.0155, Math.sin(a) * 0.0155, 0.058);
    mixtureGroup.add(lobe);
  }

  registerTarget(
    mxCore,
    'Mixture Vernier',
    'Cycle Rich / Lean / Cutoff',
    () => {
      onPlayClick();
      const cur = sim.state.controls.mixture;
      const next = cur > 0.85 ? 0.72 : cur > 0.2 ? 0.0 : 1.0;
      sim.setMixture(next);
    },
    'cockpit'
  );

  // Electric Wing Flap Selector (White Airfoil-Shaped Cessna Lever in Gated Slot)
  const flapGate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.054, 0.008)),
    brushedAlumMat
  );
  flapGate.position.set(0.088, 1.182, -1.212);
  flapGate.rotation.x = -0.35;
  group.add(flapGate);

  const flapLeverGroup = new THREE.Group();
  flapLeverGroup.position.set(0.088, 1.182, -1.215);
  group.add(flapLeverGroup);

  const flapArm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0032, 0.0032, 0.036, 10)).rotateX(Math.PI / 2),
    chromeMat
  );
  flapArm.position.set(0, 0, 0.018);

  const airfoilKnob = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.026, 0.009, 0.018)),
    whiteSwitchMat
  );
  airfoilKnob.position.set(0, 0, 0.036);
  flapLeverGroup.add(flapArm, airfoilKnob);

  registerTarget(
    airfoilKnob,
    'Wing Flap Selector',
    'Step 0° / 10° / 20° / 30°',
    () => {
      onPlayClick();
      const steps = [0, 10, 20, 30] as const;
      const idx = steps.indexOf(sim.state.inspection.flapsDeg as 0 | 10 | 20 | 30);
      sim.updateInspection({ flapsDeg: steps[(idx + 1) % steps.length] });
    },
    'cockpit'
  );

  // Helper to mount crisp flush silkscreen aviation placards without Z-fighting
  const makePlacardMat = (map: THREE.CanvasTexture, emissiveGlow = 0.24) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map,
        color: 0xffffff,
        emissiveMap: map,
        emissive: new THREE.Color(0xe2e8f0),
        emissiveIntensity: emissiveGlow,
        roughness: 0.42,
        metalness: 0.18,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

  // Flap Gate Silkscreen Placard ("UP / 10° / 20° / 30°") mounted flush on sloped pedestal top
  const flapPlacard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.044, 0.058)),
    makePlacardMat(textures.placardFlapMap)
  );
  flapPlacard.position.set(0.088, 1.202, -1.171);
  flapPlacard.rotation.x = -0.78;
  group.add(flapPlacard);

  // Cabin Heat & Cabin Air Chrome Pull Knobs + Interactive Red Fuel Shutoff Valve & Placard
  const auxKnobGeo = trackGeo(new THREE.CylinderGeometry(0.0095, 0.0085, 0.016, 14)).rotateX(
    Math.PI / 2
  );
  for (const ax of [-0.022, 0.036]) {
    const k = new THREE.Mesh(auxKnobGeo, chromeMat);
    k.position.set(ax, 1.132, -1.138);
    group.add(k);
  }

  const shutoffPlacard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.068, 0.030)),
    makePlacardMat(textures.placardShutoffMap)
  );
  shutoffPlacard.position.set(0.0, 1.106, -1.101);
  shutoffPlacard.rotation.x = -0.41;
  group.add(shutoffPlacard);

  const shutoffBtn = new THREE.Mesh(auxKnobGeo, redControlMat);
  shutoffBtn.position.set(0.0, 1.074, -1.088);
  group.add(shutoffBtn);

  registerTarget(
    shutoffBtn,
    'Fuel Shutoff Valve',
    'Pull to cut off / Push to open',
    () => {
      onPlayClick();
      sim.setFuelShutoff(!sim.state.fuel.shutoffValveOpen);
    },
    'cockpit'
  );

  // Recessed Floor Fuel Selector Valve (LEFT / BOTH / RIGHT) + Silkscreen Bezel Placard
  const fuelValveBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.056, 0.062, 0.018, 28)),
    brushedAlumMat
  );
  fuelValveBase.position.set(0, 0.996, -1.03);
  group.add(fuelValveBase);

  const fuelSelPlacard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.118, 0.118)),
    makePlacardMat(textures.placardFuelSelMap)
  );
  fuelSelPlacard.rotation.x = -Math.PI / 2;
  fuelSelPlacard.position.set(0, 1.006, -1.03);
  group.add(fuelSelPlacard);

  const fuelSelGroup = new THREE.Group();
  fuelSelGroup.position.set(0, 1.012, -1.03);
  group.add(fuelSelGroup);

  const selHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.018, 16)),
    redControlMat
  );
  const selPointer = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.015, 0.014, 0.072)),
    redControlMat
  );
  selPointer.position.set(0, 0.004, -0.022);
  fuelSelGroup.add(selHub, selPointer);

  registerTarget(
    selPointer,
    'Fuel Selector Valve',
    'Cycle LEFT / BOTH / RIGHT',
    () => {
      onPlayClick();
      const order = ['LEFT', 'BOTH', 'RIGHT'] as const;
      const idx = order.indexOf(sim.state.fuel.selector);
      sim.setFuelSelector(order[(idx + 1) % order.length]);
    },
    'cockpit'
  );

  // =========================================================================
  // 8. LOWER LEFT ELECTRICAL SWITCHES, MAGNETO KEY & 10 PUSH-PULL CIRCUIT BREAKERS
  // =========================================================================
  // Recessed Subpanel Plates
  const leftSubPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.185, 0.125, 0.006)),
    anodizedBlackMat
  );
  leftSubPlate.position.set(-0.425, 1.282, -1.314);
  group.add(leftSubPlate);

  const rightSubPlate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.325, 0.145, 0.006)),
    anodizedBlackMat
  );
  rightSubPlate.position.set(0.312, 1.278, -1.314);
  group.add(rightSubPlate);

  // Silkscreen Master / Avionics / Fuel Pump Subpanel Placard mounted flush on mainPanel face (z = -1.309)
  const masterPlacard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.146, 0.034)),
    makePlacardMat(textures.placardMasterMap, 0.28)
  );
  masterPlacard.position.set(-0.398, 1.346, -1.3065);
  group.add(masterPlacard);

  // Silkscreen Magneto Key Bezel Placard ("OFF R L BOTH START") mounted flush around key barrel
  const magPlacard = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.056, 0.056)),
    makePlacardMat(textures.placardMagMap, 0.28)
  );
  magPlacard.position.set(-0.486, 1.312, -1.3065);
  group.add(magPlacard);

  // Interactive 3D Parking Brake T-Handle under lower-left pilot subpanel
  const brakeMountGeo = trackGeo(new THREE.BoxGeometry(0.034, 0.030, 0.028));
  const brakeMount = new THREE.Mesh(brakeMountGeo, anodizedBlackMat);
  brakeMount.position.set(-0.375, 1.168, -1.318);
  group.add(brakeMount);

  const parkingBrakeGroup = new THREE.Group();
  parkingBrakeGroup.position.set(-0.375, 1.168, -1.300);
  group.add(parkingBrakeGroup);

  const brakeStem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.075, 10)).rotateX(Math.PI / 2),
    chromeMat
  );
  brakeStem.position.set(0, 0, -0.018);
  const brakeCrossbar = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0095, 0.052, 6, 12)).rotateZ(Math.PI / 2),
    rubberGripMat
  );
  brakeCrossbar.position.set(0, 0, 0.022);
  parkingBrakeGroup.add(brakeStem, brakeCrossbar);

  registerTarget(
    brakeCrossbar,
    'Parking Brake Handle',
    'Pull & Twist to Set / Release',
    () => {
      onPlayClick();
      sim.setParkingBrake(!sim.state.controls.parkingBrake);
    },
    'cockpit'
  );

  // Recessed Garmin GTX 335 Transponder + Quartz Hobbs Hour Meter Unit on lower-right subpanel
  const xpdrGroup = new THREE.Group();
  xpdrGroup.position.set(0.312, 1.226, -1.310);
  group.add(xpdrGroup);

  const xpdrHousing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.214, 0.070, 0.014)),
    garminBezelMat
  );
  xpdrHousing.position.set(0, 0, 0.003);
  xpdrGroup.add(xpdrHousing);

  const xpdrFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.204, 0.062)),
    makePlacardMat(textures.transponderMap, 0.36)
  );
  xpdrFace.position.set(0, 0, 0.0106);
  xpdrGroup.add(xpdrFace);

  // Tactile transponder mode buttons on lower-right GTX bezel
  const xpdrBtnGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.007, 0.005));
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const btn = new THREE.Mesh(xpdrBtnGeo, buttonKeyMat);
      btn.position.set(0.044 + col * 0.028, 0.018 - row * 0.012, 0.012);
      xpdrGroup.add(btn);
    }
  }

  registerTarget(
    xpdrHousing,
    'Garmin GTX 335 & Hobbs Meter',
    'Inspect Avionics & Transponder',
    () => {
      onPlayClick();
      sim.setActiveTab('SYSTEMS');
    },
    'cockpit'
  );

  // Chrome Magneto Ignition Barrel & Sculpted Key Blade
  const magBarrel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0145, 0.016, 0.018, 18)).rotateX(Math.PI / 2),
    chromeMat
  );
  magBarrel.position.set(-0.486, 1.312, -1.306);
  group.add(magBarrel);

  const magKeyGroup = new THREE.Group();
  magKeyGroup.position.set(-0.486, 1.312, -1.296);
  group.add(magKeyGroup);

  const keyBow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.006, 0.032, 0.026)),
    chromeMat
  );
  keyBow.position.set(0, 0, 0.013);
  const keyGrip = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.011, 0.0032, 8, 16)),
    anodizedBlackMat
  );
  keyGrip.rotation.y = Math.PI / 2;
  keyGrip.position.set(0, 0, 0.028);
  magKeyGroup.add(keyBow, keyGrip);

  registerTarget(
    keyBow,
    'Magneto Ignition Key',
    'Step OFF / R / L / BOTH / START',
    () => {
      onPlayClick();
      const seq = ['OFF', 'R', 'L', 'BOTH', 'START'] as const;
      const idx = seq.indexOf(sim.state.controls.magneto);
      const next = seq[(idx + 1) % seq.length];
      if (next === 'START') {
        sim.quickStartEngine();
      } else {
        sim.setMagneto(next);
      }
    },
    'cockpit'
  );

  // Sculpted Split Rocker Switches (MASTER ALT, MASTER BAT, AVIONICS 1, AVIONICS 2)
  const rockerHousingGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.038, 0.012));
  const rockerPaddleShape = new THREE.Shape();
  rockerPaddleShape.moveTo(-0.005, -0.016);
  rockerPaddleShape.lineTo(0.011, -0.014);
  rockerPaddleShape.quadraticCurveTo(0.005, 0, 0.011, 0.014);
  rockerPaddleShape.lineTo(-0.005, 0.016);
  rockerPaddleShape.closePath();
  const rockerPaddleGeo = trackGeo(
    new THREE.ExtrudeGeometry(rockerPaddleShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 2,
    })
  );
  rockerPaddleGeo.rotateY(-Math.PI / 2);
  rockerPaddleGeo.translate(0.008, 0, 0);

  const makeRockerSwitch = (
    x: number,
    y: number,
    mat: THREE.Material,
    label: string,
    hint: string,
    onClick: () => void
  ): THREE.Group => {
    const housing = new THREE.Mesh(rockerHousingGeo, garminBezelMat);
    housing.position.set(x, y, -1.309);
    group.add(housing);

    const pivot = new THREE.Group();
    pivot.position.set(x, y, -1.304);
    group.add(pivot);

    const paddle = new THREE.Mesh(rockerPaddleGeo, mat);
    pivot.add(paddle);

    registerTarget(
      paddle,
      label,
      hint,
      () => {
        onPlayClick();
        onClick();
      },
      'cockpit'
    );
    return pivot;
  };

  const swMasterAlt = makeRockerSwitch(
    -0.442,
    1.312,
    redControlMat,
    'MASTER ALT',
    'Toggle Alternator',
    () => sim.setElectricalSwitch('masterAlt', !sim.state.electrical.masterAlt)
  );
  const swMasterBat = makeRockerSwitch(
    -0.418,
    1.312,
    redControlMat,
    'MASTER BAT',
    'Toggle Main Battery',
    () => sim.setElectricalSwitch('masterBat', !sim.state.electrical.masterBat)
  );
  const swAvn1 = makeRockerSwitch(
    -0.382,
    1.312,
    whiteSwitchMat,
    'AVIONICS BUS 1',
    'Toggle Bus 1',
    () => sim.setElectricalSwitch('avionicsBus1Switch', !sim.state.electrical.avionicsBus1Switch)
  );
  const swAvn2 = makeRockerSwitch(
    -0.358,
    1.312,
    whiteSwitchMat,
    'AVIONICS BUS 2',
    'Toggle Bus 2',
    () => sim.setElectricalSwitch('avionicsBus2Switch', !sim.state.electrical.avionicsBus2Switch)
  );

  // Lower Aviation Toggle Switches (Brushed Chrome Hex Nut + Tapered Bat Lever)
  const hexNutGeo = trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 6)).rotateX(
    Math.PI / 2
  );
  const batLeverGeo = trackGeo(new THREE.CylinderGeometry(0.0038, 0.0018, 0.024, 10)).rotateX(
    Math.PI / 2
  );

  const makeToggleSwitch = (
    x: number,
    y: number,
    label?: string,
    hint?: string,
    onClick?: () => void
  ): THREE.Group => {
    const nut = new THREE.Mesh(hexNutGeo, chromeMat);
    nut.position.set(x, y, -1.309);
    group.add(nut);

    const pivot = new THREE.Group();
    pivot.position.set(x, y, -1.307);
    group.add(pivot);

    const bat = new THREE.Mesh(batLeverGeo, chromeMat);
    bat.position.set(0, 0, 0.012);
    pivot.add(bat);

    if (label && hint && onClick) {
      registerTarget(
        bat,
        label,
        hint,
        () => {
          onPlayClick();
          onClick();
        },
        'cockpit'
      );
    }
    return pivot;
  };

  const swFuelPump = makeToggleSwitch(
    -0.478,
    1.252,
    'AUX FUEL PUMP',
    'Toggle Electric Fuel Pump',
    () => sim.setAuxFuelPump(!sim.state.fuel.auxPumpSwitch)
  );
  const swLdgLight = makeToggleSwitch(
    -0.444,
    1.252,
    'LANDING LIGHT',
    'Toggle Wing Landing Lamp',
    () => sim.setElectricalSwitch('landingLightSwitch', !sim.state.electrical.landingLightSwitch)
  );
  const swTaxi = makeToggleSwitch(
    -0.412,
    1.252,
    'TAXI LIGHT',
    'Toggle Taxi Light',
    () => sim.setElectricalSwitch('taxiLightSwitch', !sim.state.electrical.taxiLightSwitch)
  );
  const swNav = makeToggleSwitch(
    -0.380,
    1.252,
    'BEACON / STROBE LIGHTS',
    'Toggle Beacon & Nav Lights',
    () =>
      sim.setElectricalSwitch('beaconStrobeSwitch', !sim.state.electrical.beaconStrobeSwitch)
  );
  const swPitot = makeToggleSwitch(
    -0.348,
    1.252,
    'PITOT HEAT',
    'Toggle Pitot Heater',
    () => sim.setElectricalSwitch('pitotHeatSwitch', !sim.state.electrical.pitotHeatSwitch)
  );

  // 10 Functional 3-Part Push-Pull Circuit Breakers (Chrome Nut + White Trip Sleeve + Black Cap)
  const cbCollarGeo = trackGeo(new THREE.CylinderGeometry(0.0082, 0.0082, 0.006, 6)).rotateX(
    Math.PI / 2
  );
  const cbSleeveGeo = trackGeo(new THREE.CylinderGeometry(0.0056, 0.0056, 0.022, 12)).rotateX(
    Math.PI / 2
  );
  const cbCapGeo = trackGeo(new THREE.CylinderGeometry(0.0072, 0.0072, 0.008, 14)).rotateX(
    Math.PI / 2
  );

  const breakerGroups = new Map<CircuitBreakerId, THREE.Group>();
  ELECTRICAL_SPECS.breakers.forEach((b, idx) => {
    const row = Math.floor(idx / 5);
    const col = idx % 5;
    const bx = 0.194 + col * 0.058;
    const by = 1.320 - row * 0.044;

    const collar = new THREE.Mesh(cbCollarGeo, chromeMat);
    collar.position.set(bx, by, -1.309);
    group.add(collar);

    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, -1.304);
    group.add(bGroup);

    const sleeve = new THREE.Mesh(cbSleeveGeo, whiteSwitchMat);
    sleeve.position.set(0, 0, -0.004);
    const cap = new THREE.Mesh(cbCapGeo, anodizedBlackMat);
    cap.position.set(0, 0, 0.008);
    bGroup.add(sleeve, cap);
    breakerGroups.set(b.id, bGroup);

    registerTarget(
      cap,
      `${b.label} Breaker (${b.ratingAmps}A)`,
      'Pull / Reset Circuit',
      () => {
        onPlayClick();
        sim.toggleCircuitBreaker(b.id);
      },
      'electrical'
    );
  });

  // =========================================================================
  // 9. ARTICULATED RUDDER & TOE-BRAKE PEDALS + SCULPTED LEATHER BUCKET SEATS
  // =========================================================================
  const pedalArmGeo = trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 10));
  const pedalPlateGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.115, 0.014));
  const pedalRibGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.007, 0.005));

  const rudderPedalPivots: Array<{ group: THREE.Group; isRightPedal: boolean }> = [];
  for (const sx of [-0.285, 0.285]) {
    for (const [pIdx, px] of ([-0.088, 0.088] as const).entries()) {
      const pGroup = new THREE.Group();
      pGroup.position.set(sx + px, 1.085, -1.42);
      group.add(pGroup);

      const arm = new THREE.Mesh(pedalArmGeo, anodizedBlackMat);
      arm.position.set(0, 0.08, -0.02);
      arm.rotation.x = 0.22;
      pGroup.add(arm);

      const plate = new THREE.Mesh(pedalPlateGeo, brushedAlumMat);
      plate.rotation.x = -0.25;
      pGroup.add(plate);

      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(pedalRibGeo, anodizedBlackMat);
        rib.position.set(0, r * 0.018, 0.009);
        rib.rotation.x = -0.25;
        pGroup.add(rib);
      }

      rudderPedalPivots.push({ group: pGroup, isRightPedal: pIdx === 1 });
    }
  }

  // Sculpted Ergonomic Bucket Seat Cushion & Lumbar Backrest Profiles
  const seatPanProfile = new THREE.Shape();
  seatPanProfile.moveTo(0, 0.02);
  seatPanProfile.quadraticCurveTo(0.22, -0.005, 0.44, 0.012);
  seatPanProfile.quadraticCurveTo(0.49, 0.025, 0.47, 0.085);
  seatPanProfile.quadraticCurveTo(0.36, 0.115, 0.18, 0.095);
  seatPanProfile.quadraticCurveTo(0.04, 0.085, 0, 0.02);
  const seatPanGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatPanProfile, {
      depth: 0.41,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.022,
      bevelSegments: 4,
    })
  );
  seatPanGeo.rotateY(Math.PI / 2);
  seatPanGeo.translate(-0.205, 0, 0.22);

  const seatBackProfile = new THREE.Shape();
  seatBackProfile.moveTo(0, 0);
  seatBackProfile.lineTo(0.075, 0.015);
  seatBackProfile.quadraticCurveTo(0.11, 0.22, 0.075, 0.48);
  seatBackProfile.quadraticCurveTo(0.05, 0.54, 0.0, 0.52);
  seatBackProfile.quadraticCurveTo(-0.02, 0.28, 0, 0);
  const seatBackGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatBackProfile, {
      depth: 0.39,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 4,
    })
  );
  seatBackGeo.rotateY(Math.PI / 2);
  seatBackGeo.translate(-0.195, 0, 0);

  const sideBolsterGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.36, 8, 14));
  const headrestGeo = trackGeo(
    new THREE.CapsuleGeometry(0.056, 0.14, 10, 16)
  );
  headrestGeo.rotateZ(Math.PI / 2);
  headrestGeo.scale(1, 0.92, 0.62);

  const hrPostGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 10));
  const seatRailGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.02, 0.58));
  const seatLegGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.095, 10));
  const buckleGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.036, 0.014));

  for (const sx of [-0.275, 0.275]) {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(sx, 0.965, -0.52);
    group.add(seatGroup);

    // Floor Slide Tracks + Tubular Aluminum Support Legs
    for (const rx of [-0.15, 0.15]) {
      const rail = new THREE.Mesh(seatRailGeo, brushedAlumMat);
      rail.position.set(rx, 0.01, 0.02);
      seatGroup.add(rail);

      for (const lz of [-0.16, 0.14]) {
        const leg = new THREE.Mesh(seatLegGeo, anodizedBlackMat);
        leg.position.set(rx, 0.055, lz);
        seatGroup.add(leg);
      }
    }

    // Contoured Leather Pan
    const pan = new THREE.Mesh(seatPanGeo, leatherMat);
    pan.position.set(0, 0.072, 0.0);
    pan.castShadow = true;
    pan.receiveShadow = true;
    seatGroup.add(pan);

    // Contoured Lumbar Backrest
    const back = new THREE.Mesh(seatBackGeo, leatherMat);
    back.position.set(0, 0.135, 0.205);
    back.rotation.x = -0.17;
    back.castShadow = true;
    seatGroup.add(back);

    // Sculpted Side Torso Bolsters
    for (const bx of [-0.195, 0.195]) {
      const bol = new THREE.Mesh(sideBolsterGeo, leatherMat);
      bol.position.set(bx, 0.36, 0.195);
      bol.rotation.x = -0.17;
      seatGroup.add(bol);
    }

    // Twin Chrome Headrest Posts + Contoured Headrest
    for (const hx of [-0.068, 0.068]) {
      const post = new THREE.Mesh(hrPostGeo, chromeMat);
      post.position.set(hx, 0.65, 0.265);
      post.rotation.x = -0.14;
      seatGroup.add(post);
    }
    const hr = new THREE.Mesh(headrestGeo, leatherMat);
    hr.position.set(0, 0.725, 0.278);
    seatGroup.add(hr);

    // Diagonal 3-Point Shoulder Harness Strap & Brushed Aluminum Lift-Latch Buckle
    const beltCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx < 0 ? -0.16 : 0.16, 0.61, 0.22),
      new THREE.Vector3(sx < 0 ? -0.05 : 0.05, 0.39, 0.16),
      new THREE.Vector3(sx < 0 ? 0.12 : -0.12, 0.19, 0.11),
    ]);
    const beltMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(beltCurve, 16, 0.013, 8, false)),
      seatbeltMat
    );
    beltMesh.scale.set(1, 1, 0.35);
    seatGroup.add(beltMesh);

    const buckle = new THREE.Mesh(buckleGeo, brushedAlumMat);
    buckle.position.set(sx < 0 ? 0.11 : -0.11, 0.18, 0.06);
    buckle.rotation.x = 0.35;
    seatGroup.add(buckle);
  }

  // Sculpted Rear Passenger Bench Seat + Twin Headrests
  const rearPanGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatPanProfile, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
    })
  );
  rearPanGeo.rotateY(Math.PI / 2);
  rearPanGeo.translate(-0.48, 0, 0.22);

  const rearBackGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatBackProfile, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.02,
      bevelSegments: 3,
    })
  );
  rearBackGeo.rotateY(Math.PI / 2);
  rearBackGeo.translate(-0.48, 0, 0);

  const rearPan = new THREE.Mesh(rearPanGeo, leatherMat);
  rearPan.position.set(0, 1.03, 0.22);
  group.add(rearPan);

  const rearBack = new THREE.Mesh(rearBackGeo, leatherMat);
  rearBack.position.set(0, 1.09, 0.42);
  rearBack.rotation.x = -0.15;
  group.add(rearBack);

  for (const rx of [-0.26, 0.26]) {
    const rHr = new THREE.Mesh(headrestGeo, leatherMat);
    rHr.position.set(rx, 1.66, 0.48);
    group.add(rHr);
  }

  // =========================================================================
  // 10. REAL-TIME SIMULATION STATE SYNCHRONIZATION
  // =========================================================================
  const updateFromState = (state: AircraftState) => {
    const insp = state.inspection;

    // Control Yokes: smooth aileron roll + elevator push/pull
    yokePivots.forEach((yp) => {
      yp.rotation.z = -insp.controlTestAileron * 0.58;
      yp.position.z = -1.155 + insp.controlTestElevator * 0.075;
    });

    // Articulated Rudder Pedals: opposite fore/aft travel
    rudderPedalPivots.forEach(({ group: pg, isRightPedal }) => {
      const sign = isRightPedal ? 1 : -1;
      pg.position.z = -1.43 - sign * insp.controlTestRudder * 0.045;
      pg.rotation.x = -sign * insp.controlTestRudder * 0.18;
    });

    // Pitch Trim Wheel visual feedback with elevator deflection
    trimWheelGroup.rotation.x = insp.controlTestElevator * 1.4;

    // Rocker & Toggle Switches
    swMasterAlt.rotation.x = state.electrical.masterAlt ? -0.32 : 0.32;
    swMasterBat.rotation.x = state.electrical.masterBat ? -0.32 : 0.32;
    swAvn1.rotation.x = state.electrical.avionicsBus1Switch ? -0.32 : 0.32;
    swAvn2.rotation.x = state.electrical.avionicsBus2Switch ? -0.32 : 0.32;

    swFuelPump.rotation.x = state.fuel.auxPumpSwitch ? -0.45 : 0.45;
    swLdgLight.rotation.x = state.electrical.landingLightSwitch ? -0.45 : 0.45;
    swTaxi.rotation.x = state.electrical.taxiLightSwitch ? -0.45 : 0.45;
    swNav.rotation.x = state.electrical.beaconStrobeSwitch ? -0.45 : 0.45;
    swPitot.rotation.x = state.electrical.pitotHeatSwitch ? -0.45 : 0.45;

    // Magneto Ignition Key Rotation
    const magAngles = { OFF: 0.55, R: 0.22, L: -0.1, BOTH: -0.42, START: -0.78 };
    magKeyGroup.rotation.z = magAngles[state.controls.magneto];

    // Vernier Throttle & Mixture Plunger Travel
    throttleGroup.position.z = -1.18 - state.controls.throttle * 0.078;
    mixtureGroup.position.z = -1.18 - state.controls.mixture * 0.078;

    // Wing Flap Lever Position (0° top -> 30° bottom)
    const flapNorm = insp.flapsDeg / 30;
    flapLeverGroup.position.y = 1.198 - flapNorm * 0.032;
    flapLeverGroup.rotation.x = -0.35 + flapNorm * 0.45;

    // Floor Fuel Selector Valve Pointer & Fuel Shutoff Valve Push/Pull
    const selAngles = { LEFT: 0.72, BOTH: 0, RIGHT: -0.72 };
    fuelSelGroup.rotation.y = selAngles[state.fuel.selector];
    shutoffBtn.position.z = state.fuel.shutoffValveOpen ? -1.122 : -1.094;

    // Interactive Parking Brake T-Handle (pulled out & twisted 90 deg when set)
    parkingBrakeGroup.position.z = state.controls.parkingBrake ? -1.262 : -1.300;
    parkingBrakeGroup.rotation.z = state.controls.parkingBrake ? Math.PI * 0.5 : 0;

    // 10 Push-Pull Circuit Breakers (white trip sleeve slides out when pulled/tripped!)
    breakerGroups.forEach((bg, id) => {
      const closed = state.electrical.breakers[id];
      bg.position.z = closed ? -1.304 : -1.288;
    });

    // Subtle live compass card vibration when engine runs
    const vib = state.engine.rpm > 200 ? Math.sin(state.simTimeSec * 42) * 0.008 : 0;
    compassCard.rotation.y = Math.PI * 0.5 + vib;
  };

  return {
    group,
    updateFromState,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
