import * as THREE from 'three';
import { AircraftState } from '../core/AircraftState';
import { FUEL_SPECS, SubsystemVisibilityKey } from '../core/c172sSpecs';
import { SimulationEngine } from '../core/SimulationEngine';
import {
  createContouredHullPatch,
  createCurvedOmniVisionGeometry,
  createCurvedWindshieldGeometry,
  createLoftedAirfoilSurface,
  createLoftedShell,
  createOpenWheelPantGeometries,
  createPartialLoftShell,
  createTaperedSpringBladeGeometry,
  evalHullPoint,
  LoftStation,
  WingSpanStation,
} from './aircraftGeometry';
import { buildDetailedCockpit } from './CockpitBuilder';
import { buildEngineAssembly, EngineAssemblyHandle } from './EngineAssemblyBuilder';
import { CockpitG1000Textures } from './G1000CanvasRenderer';
import { ProceduralTextureSet } from './proceduralTextures';

export interface InteractiveHitTarget {
  mesh: THREE.Object3D;
  label: string;
  hint: string;
  componentId?: string;
  onClick: () => void;
}

export interface C172SAircraftHandle {
  root: THREE.Group;
  engineRig: EngineAssemblyHandle;
  interactables: InteractiveHitTarget[];
  externalModelSlot: THREE.Group;
  update: (state: AircraftState, dt: number) => void;
  dispose: () => void;
}

/**
 * Depth-preserving Fresnel Rim-Ghost X-Ray ShaderMaterial.
 */
function createXrayFresnelMaterial(colorHex: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(viewDir, normalize(vNormal)));
        float fresnel = pow(1.0 - ndotv, 2.3);
        float alpha = clamp(uOpacity * 0.4 + fresnel * (uOpacity * 2.0 + 0.25), 0.05, 0.85);
        vec3 col = mix(uColor * 0.55, vec3(0.92, 0.96, 1.0), fresnel);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Master continuous C172S superellipse hull stations (firewall z=-1.68 through cabin to tail tip z=+4.46)
export const C172S_HULL_STATIONS: LoftStation[] = [
  { z: -1.68, cy: 1.35, rx: 0.560, ryTop: 0.43, ryBot: 0.43, powerTop: 3.1, powerBot: 3.0 },
  { z: -1.36, cy: 1.39, rx: 0.588, ryTop: 0.54, ryBot: 0.47, powerTop: 3.1, powerBot: 3.0 },
  { z: -1.04, cy: 1.43, rx: 0.598, ryTop: 0.67, ryBot: 0.51, powerTop: 3.0, powerBot: 3.0 },
  { z: -0.52, cy: 1.44, rx: 0.600, ryTop: 0.66, ryBot: 0.52, powerTop: 3.0, powerBot: 3.0 },
  { z: 0.00, cy: 1.44, rx: 0.598, ryTop: 0.66, ryBot: 0.52, powerTop: 3.0, powerBot: 3.0 },
  { z: 0.56, cy: 1.45, rx: 0.586, ryTop: 0.61, ryBot: 0.53, powerTop: 2.9, powerBot: 2.9 },
  { z: 0.84, cy: 1.45, rx: 0.556, ryTop: 0.50, ryBot: 0.52, powerTop: 2.7, powerBot: 2.8 },
  { z: 1.15, cy: 1.44, rx: 0.514, ryTop: 0.41, ryBot: 0.49, powerTop: 2.5, powerBot: 2.6 },
  { z: 1.55, cy: 1.43, rx: 0.456, ryTop: 0.35, ryBot: 0.44, powerTop: 2.3, powerBot: 2.4 },
  { z: 2.05, cy: 1.43, rx: 0.386, ryTop: 0.30, ryBot: 0.37, powerTop: 2.2, powerBot: 2.3 },
  { z: 2.65, cy: 1.44, rx: 0.302, ryTop: 0.25, ryBot: 0.29, powerTop: 2.1, powerBot: 2.1 },
  { z: 3.25, cy: 1.46, rx: 0.218, ryTop: 0.20, ryBot: 0.21, powerTop: 2.0, powerBot: 2.0 },
  { z: 3.88, cy: 1.48, rx: 0.130, ryTop: 0.15, ryBot: 0.14, powerTop: 2.0, powerBot: 2.0 },
  { z: 4.36, cy: 1.49, rx: 0.052, ryTop: 0.085, ryBot: 0.068, powerTop: 2.0, powerBot: 2.0 },
  { z: 4.46, cy: 1.49, rx: 0.012, ryTop: 0.020, ryBot: 0.020, powerTop: 2.0, powerBot: 2.0 },
];

/**
 * Constructs a high-detail, high-triangle sculptural Cessna 172S Skyhawk SP (NAV III / G1000)
 * grounded flush on Y = 0 (nose pointing along -Z, wingspan 11.00 m, length 8.28 m).
 */
export function buildC172SAircraft(
  sim: SimulationEngine,
  textures: ProceduralTextureSet,
  g1000Textures: CockpitG1000Textures,
  onPlayClick: () => void
): C172SAircraftHandle {
  const root = new THREE.Group();
  root.name = 'C172S_Skyhawk_Root';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const interactables: InteractiveHitTarget[] = [];

  const registerTarget = (
    mesh: THREE.Object3D,
    label: string,
    hint: string,
    onClick: () => void,
    componentId?: string
  ) => {
    mesh.layers.enable(1);
    if (componentId) mesh.userData.componentId = componentId;
    interactables.push({ mesh, label, hint, componentId, onClick });
  };

  // --- High-Definition Executive Clearcoat Aviation PBR Materials ---
  const exteriorPaintMat = new THREE.MeshPhysicalMaterial({
    map: textures.fuselageAlbedo,
    bumpMap: textures.fuselageBump,
    bumpScale: 0.0042,
    roughnessMap: textures.fuselageRoughness,
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.86,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.28,
  });
  const wingPaintMat = new THREE.MeshPhysicalMaterial({
    map: textures.wingAlbedo,
    bumpMap: textures.wingBump,
    bumpScale: 0.0038,
    roughnessMap: textures.wingRoughness,
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.16,
    clearcoat: 0.82,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.24,
  });
  const carbonTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x16181c,
    roughness: 0.26,
    metalness: 0.34,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.32,
  });
  const silverStripeMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa2ac,
    roughness: 0.20,
    metalness: 0.84,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.38,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    roughness: 0.45,
    metalness: 0.78,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf2,
    roughness: 0.1,
    metalness: 0.98,
    envMapIntensity: 1.5,
  });
  const rubberTireMat = new THREE.MeshStandardMaterial({
    color: 0x131518,
    bumpMap: textures.tireBump,
    bumpScale: 0.014,
    roughness: 0.88,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x26323e,
    roughness: 0.04,
    metalness: 0.25,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const upperCowlMat = exteriorPaintMat.clone();
  upperCowlMat.side = THREE.DoubleSide;
  const lowerCowlMat = carbonTrimMat.clone();
  lowerCowlMat.side = THREE.DoubleSide;
  const cockpitInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.76,
    metalness: 0.12,
  });
  const seatLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x2b2e33,
    roughness: 0.62,
    metalness: 0.08,
  });
  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x111316,
    roughness: 0.56,
    metalness: 0.32,
  });
  const windowRubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f1114,
    roughness: 0.86,
    metalness: 0.04,
  });
  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c0e,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const brakeHoseMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.68,
    metalness: 0.22,
  });
  const registrationDecalMat = new THREE.MeshPhysicalMaterial({
    map: textures.registrationDecalMap,
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.06,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const xraySkinMat = createXrayFresnelMaterial(0x94a3b8, 0.2);

  materials.push(
    exteriorPaintMat,
    wingPaintMat,
    carbonTrimMat,
    silverStripeMat,
    darkMetalMat,
    chromeMat,
    rubberTireMat,
    glassMat,
    upperCowlMat,
    lowerCowlMat,
    cockpitInteriorMat,
    seatLeatherMat,
    panelMat,
    windowRubberMat,
    wheelWellMat,
    brakeHoseMat,
    registrationDecalMat,
    xraySkinMat
  );

  const exteriorSkinMeshes: { mesh: THREE.Mesh; baseMat: THREE.Material }[] = [];
  const trackExteriorMesh = (mesh: THREE.Mesh, baseMat: THREE.Material, componentId: string) => {
    mesh.userData.componentId = componentId;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    exteriorSkinMeshes.push({ mesh, baseMat });
  };

  // --- Subsystem Root Groups ---
  const groups: Record<SubsystemVisibilityKey, THREE.Group> = {
    fuselage: new THREE.Group(),
    wings: new THREE.Group(),
    cowling: new THREE.Group(),
    engine: new THREE.Group(),
    fuelTanks: new THREE.Group(),
    electrical: new THREE.Group(),
    cockpit: new THREE.Group(),
    landingGear: new THREE.Group(),
  };
  Object.entries(groups).forEach(([key, grp]) => {
    grp.name = `Subsystem_${key}`;
    root.add(grp);
  });

  const externalModelSlot = new THREE.Group();
  externalModelSlot.name = 'External_GLB_Overlay';
  root.add(externalModelSlot);

  // =========================================================================
  // 1. UNIFIED SMOOTH-LOFTED FUSELAGE, CONTOURED COCKPIT, DOORS & TAILCONE
  //    Every cockpit panel, cheek, door, pillar, roof & tailcone shares ONE
  //    continuous C1 superellipse aerodynamic hull (zero boxy blocks or steps).
  // =========================================================================
  const fuselageGroup = groups.fuselage;

  const hullStations = C172S_HULL_STATIONS;

  // 1A. Continuous Lower Cabin Belly Cradle (z=-1.68..+0.58, smooth lower hull up to door sills)
  const lowerBellyGeo = createContouredHullPatch(
    hullStations,
    -1.68,
    0.58,
    -Math.PI + 0.18,
    -0.18,
    { zSteps: 22, thetaSteps: 32, thickness: 0.04 }
  );
  geometries.push(lowerBellyGeo);
  const lowerBelly = new THREE.Mesh(lowerBellyGeo, exteriorPaintMat);
  trackExteriorMesh(lowerBelly, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(lowerBelly);

  // Sculpted interior cabin floorboard
  const floorboardGeo = new THREE.BoxGeometry(1.10, 0.055, 2.24);
  geometries.push(floorboardGeo);
  const floorboard = new THREE.Mesh(floorboardGeo, cockpitInteriorMat);
  floorboard.position.set(0, 0.92, -0.52);
  fuselageGroup.add(floorboard);

  // 1B. Smooth Forward Nose Coaming Deck ahead of windshield & G1000 panel (z=-1.68..-1.39)
  const coamingStations: LoftStation[] = [
    { z: -1.68, cy: 1.35, rx: 0.560, ryTop: 0.43, ryBot: 0.43, powerTop: 3.1, powerBot: 3.0 },
    { z: -1.53, cy: 1.37, rx: 0.576, ryTop: 0.42, ryBot: 0.45, powerTop: 3.1, powerBot: 3.0 },
    { z: -1.39, cy: 1.39, rx: 0.587, ryTop: 0.39, ryBot: 0.47, powerTop: 3.1, powerBot: 3.0 },
  ];
  const fwdFuselageGeo = createLoftedShell(coamingStations, 56, true, false);
  geometries.push(fwdFuselageGeo);
  const fwdFuselage = new THREE.Mesh(fwdFuselageGeo, exteriorPaintMat);
  trackExteriorMesh(fwdFuselage, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(fwdFuselage);

  // 1C. Smooth Compound-Curved Cabin Roof Crown (z=-1.04..+0.58, seamlessly blending into tailcone)
  const cabinRoofGeo = createContouredHullPatch(
    hullStations,
    -1.05,
    0.58,
    0.78,
    Math.PI - 0.78,
    { zSteps: 18, thetaSteps: 28, thickness: 0.042 }
  );
  geometries.push(cabinRoofGeo);
  const cabinRoof = new THREE.Mesh(cabinRoofGeo, exteriorPaintMat);
  trackExteriorMesh(cabinRoof, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(cabinRoof);

  // Seamless Aerodynamic Wing-Root-to-Roof Fillet Fairings (blending cabin crown into high wing)
  const wingFairingStations: LoftStation[] = [
    { z: -1.04, cy: 2.04, rx: 0.54, ryTop: 0.08, ryBot: 0.05, powerTop: 2.6, powerBot: 2.6 },
    { z: -0.70, cy: 2.08, rx: 0.65, ryTop: 0.11, ryBot: 0.07, powerTop: 2.6, powerBot: 2.6 },
    { z: -0.05, cy: 2.08, rx: 0.65, ryTop: 0.11, ryBot: 0.07, powerTop: 2.6, powerBot: 2.6 },
    { z: 0.56, cy: 2.03, rx: 0.56, ryTop: 0.08, ryBot: 0.05, powerTop: 2.5, powerBot: 2.5 },
  ];
  const wingFairingGeo = createLoftedShell(wingFairingStations, 36, true, true);
  geometries.push(wingFairingGeo);
  const wingFairing = new THREE.Mesh(wingFairingGeo, exteriorPaintMat);
  trackExteriorMesh(wingFairing, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(wingFairing);

  // 1D. Continuous Contoured Side Cheeks, B-Pillars, Aft Walls, C-Pillars, Side Glass & Flush Livery
  const makeSideAngle = (side: -1 | 1, thRight: number) => (side === 1 ? thRight : Math.PI - thRight);
  const makeSideRange = (side: -1 | 1, a: number, b: number): [number, number] => {
    const t0 = makeSideAngle(side, a);
    const t1 = makeSideAngle(side, b);
    return t0 < t1 ? [t0, t1] : [t1, t0];
  };

  for (const side of [-1, 1] as const) {
    // Forward cabin contoured side cheek (z=-1.41..-1.03, curving smoothly from cowling to door edge)
    const [fc0, fc1] = makeSideRange(side, -0.28, 0.42);
    const fwdCheekGeo = createContouredHullPatch(hullStations, -1.41, -1.03, fc0, fc1, {
      zSteps: 8,
      thetaSteps: 10,
      thickness: 0.042,
    });
    geometries.push(fwdCheekGeo);
    const fCheek = new THREE.Mesh(fwdCheekGeo, exteriorPaintMat);
    trackExteriorMesh(fCheek, exteriorPaintMat, 'fuselage');
    fuselageGroup.add(fCheek);

    // Flush contoured carbon-graphite + silver accent stripe across forward nose/cheek
    const [fs0, fs1] = makeSideRange(side, -0.045, 0.055);
    const fwdStripeGeo = createContouredHullPatch(hullStations, -1.68, -1.03, fs0, fs1, {
      zSteps: 10,
      thetaSteps: 6,
      radialOffset: 0.005,
    });
    const [fsl0, fsl1] = makeSideRange(side, 0.055, 0.095);
    const fwdSilverGeo = createContouredHullPatch(hullStations, -1.68, -1.03, fsl0, fsl1, {
      zSteps: 10,
      thetaSteps: 4,
      radialOffset: 0.005,
    });
    geometries.push(fwdStripeGeo, fwdSilverGeo);
    const fStripe = new THREE.Mesh(fwdStripeGeo, carbonTrimMat);
    const fSilver = new THREE.Mesh(fwdSilverGeo, silverStripeMat);
    trackExteriorMesh(fStripe, carbonTrimMat, 'fuselage');
    trackExteriorMesh(fSilver, silverStripeMat, 'fuselage');
    fuselageGroup.add(fStripe, fSilver);

    // Smooth curved B-Pillar (z=-0.06..+0.06, rising continuously from sill to roof eave)
    const [bp0, bp1] = makeSideRange(side, -0.28, 0.80);
    const bPillarGeo = createContouredHullPatch(hullStations, -0.06, 0.06, bp0, bp1, {
      zSteps: 4,
      thetaSteps: 12,
      thickness: 0.044,
    });
    geometries.push(bPillarGeo);
    const bPil = new THREE.Mesh(bPillarGeo, exteriorPaintMat);
    trackExteriorMesh(bPil, exteriorPaintMat, 'fuselage');
    fuselageGroup.add(bPil);

    // Smooth curved aft cabin lower side wall (z=+0.05..+0.58)
    const [aw0, aw1] = makeSideRange(side, -0.28, 0.22);
    const aftWallGeo = createContouredHullPatch(hullStations, 0.05, 0.58, aw0, aw1, {
      zSteps: 10,
      thetaSteps: 10,
      thickness: 0.044,
    });
    geometries.push(aftWallGeo);
    const aftWall = new THREE.Mesh(aftWallGeo, exteriorPaintMat);
    trackExteriorMesh(aftWall, exteriorPaintMat, 'fuselage');
    fuselageGroup.add(aftWall);

    // Flush contoured carbon-graphite + silver stripe across B-pillar & aft cabin wall into tailcone
    const [as0, as1] = makeSideRange(side, -0.045, 0.055);
    const aftStripeGeo = createContouredHullPatch(hullStations, -0.06, 0.58, as0, as1, {
      zSteps: 10,
      thetaSteps: 6,
      radialOffset: 0.005,
    });
    const [asl0, asl1] = makeSideRange(side, 0.055, 0.095);
    const aftSilverGeo = createContouredHullPatch(hullStations, -0.06, 0.58, asl0, asl1, {
      zSteps: 10,
      thetaSteps: 4,
      radialOffset: 0.005,
    });
    geometries.push(aftStripeGeo, aftSilverGeo);
    const aStripe = new THREE.Mesh(aftStripeGeo, carbonTrimMat);
    const aSilver = new THREE.Mesh(aftSilverGeo, silverStripeMat);
    trackExteriorMesh(aStripe, carbonTrimMat, 'fuselage');
    trackExteriorMesh(aSilver, silverStripeMat, 'fuselage');
    fuselageGroup.add(aStripe, aSilver);

    // Smooth curved C-Pillar transitioning aft cabin window into tailcone (z=+0.45..+0.59)
    const [cp0, cp1] = makeSideRange(side, 0.19, 0.82);
    const cPillarGeo = createContouredHullPatch(hullStations, 0.45, 0.59, cp0, cp1, {
      zSteps: 5,
      thetaSteps: 10,
      thickness: 0.044,
    });
    geometries.push(cPillarGeo);
    const cPil = new THREE.Mesh(cPillarGeo, exteriorPaintMat);
    trackExteriorMesh(cPil, exteriorPaintMat, 'fuselage');
    fuselageGroup.add(cPil);

    // Compound-curved flush rear side window glass (recessed cleanly inside curved cabin frame)
    const [rw0, rw1] = makeSideRange(side, 0.20, 0.79);
    const rearSideGlassGeo = createContouredHullPatch(hullStations, 0.04, 0.47, rw0, rw1, {
      zSteps: 8,
      thetaSteps: 10,
      radialOffset: -0.014,
    });
    geometries.push(rearSideGlassGeo);
    const sideWin = new THREE.Mesh(rearSideGlassGeo, glassMat);
    sideWin.renderOrder = 3;
    fuselageGroup.add(sideWin);

    // Black rubber rear side window perimeter gasket
    const rwPts: THREE.Vector3[] = [];
    const rwThBot = makeSideAngle(side, 0.205);
    const rwThTop = makeSideAngle(side, 0.785);
    for (let i = 0; i <= 5; i++) {
      const p = evalHullPoint(hullStations, THREE.MathUtils.lerp(0.05, 0.46, i / 5), rwThBot, -0.002);
      rwPts.push(new THREE.Vector3(...p));
    }
    for (let i = 1; i <= 5; i++) {
      const p = evalHullPoint(hullStations, 0.46, THREE.MathUtils.lerp(rwThBot, rwThTop, i / 5), -0.002);
      rwPts.push(new THREE.Vector3(...p));
    }
    for (let i = 1; i <= 5; i++) {
      const p = evalHullPoint(hullStations, THREE.MathUtils.lerp(0.46, 0.05, i / 5), rwThTop, -0.002);
      rwPts.push(new THREE.Vector3(...p));
    }
    for (let i = 1; i <= 5; i++) {
      const p = evalHullPoint(hullStations, 0.05, THREE.MathUtils.lerp(rwThTop, rwThBot, i / 5), -0.002);
      rwPts.push(new THREE.Vector3(...p));
    }
    const rwGasketGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(rwPts, true),
      40,
      0.011,
      8,
      true
    );
    geometries.push(rwGasketGeo);
    fuselageGroup.add(new THREE.Mesh(rwGasketGeo, windowRubberMat));
  }

  // Flush aluminum static port plate with central orifice on forward-left fuselage cheek
  const staticPortPos = evalHullPoint(hullStations, -1.24, makeSideAngle(-1, 0.02), 0.004);
  const staticPlateGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.005, 20);
  const staticHoleGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.007, 12);
  geometries.push(staticPlateGeo, staticHoleGeo);
  const staticPlate = new THREE.Mesh(staticPlateGeo, chromeMat);
  staticPlate.rotation.z = Math.PI / 2;
  staticPlate.position.set(staticPortPos[0], staticPortPos[1], staticPortPos[2]);
  const staticHole = new THREE.Mesh(staticHoleGeo, windowRubberMat);
  staticHole.rotation.z = Math.PI / 2;
  staticHole.position.set(staticPortPos[0] - 0.001, staticPortPos[1], staticPortPos[2]);
  fuselageGroup.add(staticPlate, staticHole);

  // 1E. Sculpted Tapered Rear Fuselage & Tailcone (starts flush at cabin station z=+0.56 -> +4.46)
  const tailStations = hullStations.slice(5);
  const tailconeGeo = createLoftedShell(tailStations, 56, true, true);
  geometries.push(tailconeGeo);
  const tailcone = new THREE.Mesh(tailconeGeo, exteriorPaintMat);
  trackExteriorMesh(tailcone, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(tailcone);

  // Executive Sleek Side Livery Accent Stripes (flush curved carbon & silver ribbons tapering along tailcone)
  for (const side of [-1, 1] as const) {
    const [ts0, ts1] = makeSideRange(side, -0.045, 0.055);
    const tailCarbonGeo = createContouredHullPatch(hullStations, 0.56, 3.85, ts0, ts1, {
      zSteps: 22,
      thetaSteps: 6,
      radialOffset: 0.005,
    });
    const [tsl0, tsl1] = makeSideRange(side, 0.055, 0.095);
    const tailSilverGeo = createContouredHullPatch(hullStations, 0.56, 3.60, tsl0, tsl1, {
      zSteps: 20,
      thetaSteps: 4,
      radialOffset: 0.005,
    });
    geometries.push(tailCarbonGeo, tailSilverGeo);
    const tcMesh = new THREE.Mesh(tailCarbonGeo, carbonTrimMat);
    const tsMesh = new THREE.Mesh(tailSilverGeo, silverStripeMat);
    trackExteriorMesh(tcMesh, carbonTrimMat, 'fuselage');
    trackExteriorMesh(tsMesh, silverStripeMat, 'fuselage');
    fuselageGroup.add(tcMesh, tsMesh);

    // Flush FAA Registration Number Decal ("N172SP") contoured onto tailcone side (reads left-to-right on both sides)
    const [reg0, reg1] = makeSideRange(side, 0.14, 0.56);
    const regGeo = createContouredHullPatch(hullStations, 1.48, 2.74, reg0, reg1, {
      zSteps: 16,
      thetaSteps: 8,
      radialOffset: 0.007,
      uvMode: side === -1 ? 'decalLeft' : 'decalRight',
    });
    geometries.push(regGeo);
    const regDecal = new THREE.Mesh(regGeo, registrationDecalMat);
    regDecal.renderOrder = 2;
    fuselageGroup.add(regDecal);
  }

  // Smooth Swept A-Pillars hugging the exact wraparound windshield lateral spline
  for (const side of [-1, 1] as const) {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.558, 1.66, -1.56),
      new THREE.Vector3(side * 0.522, 1.82, -1.30),
      new THREE.Vector3(side * 0.472, 1.98, -1.03),
    ]);
    const aPillarGeo = new THREE.TubeGeometry(aPillarCurve, 20, 0.026, 14, false);
    geometries.push(aPillarGeo);
    const aPil = new THREE.Mesh(aPillarGeo, exteriorPaintMat);
    trackExteriorMesh(aPil, exteriorPaintMat, 'fuselage');
    fuselageGroup.add(aPil);
  }

  // Firewall Bulkhead (Station 0.0 Datum at z = -1.68)
  const firewallGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 32);
  geometries.push(firewallGeo);
  const firewall = new THREE.Mesh(firewallGeo, chromeMat);
  firewall.rotation.x = Math.PI / 2;
  firewall.scale.set(1.12, 1.0, 0.88);
  firewall.position.set(0, 1.35, -1.69);
  firewall.userData.componentId = 'fuselage';
  fuselageGroup.add(firewall);

  // Curved Wraparound Windshield & Smooth Compound-Curved Omni-Vision Rear Window
  const windshieldGeo = createCurvedWindshieldGeometry(36, 18);
  const rearWinGeo = createCurvedOmniVisionGeometry(hullStations, 0.56, 1.08, 28, 12);
  geometries.push(windshieldGeo, rearWinGeo);
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.renderOrder = 3;
  fuselageGroup.add(windshield);

  const rearWindow = new THREE.Mesh(rearWinGeo, glassMat);
  rearWindow.renderOrder = 3;
  fuselageGroup.add(rearWindow);

  // Matte black rubber windshield molding/gaskets (bottom coaming arch, roof header arch & A-pillar strips)
  const wsBotPts: THREE.Vector3[] = [];
  const wsTopPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const s = (i / 16) * 2 - 1;
    const arch = Math.cos(s * Math.PI * 0.5);
    wsBotPts.push(new THREE.Vector3(s * 0.558, 1.66 + arch * 0.11, -1.56 - arch * 0.16));
    wsTopPts.push(new THREE.Vector3(s * 0.472, 1.98 + arch * 0.11, -1.03 - arch * 0.05));
  }
  const wsBotGasketGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wsBotPts), 28, 0.013, 8, false);
  const wsTopGasketGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wsTopPts), 28, 0.013, 8, false);
  geometries.push(wsBotGasketGeo, wsTopGasketGeo);
  fuselageGroup.add(
    new THREE.Mesh(wsBotGasketGeo, windowRubberMat),
    new THREE.Mesh(wsTopGasketGeo, windowRubberMat)
  );
  for (const side of [-1, 1] as const) {
    const wsSideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.546, 1.66, -1.555),
      new THREE.Vector3(side * 0.510, 1.82, -1.295),
      new THREE.Vector3(side * 0.460, 1.98, -1.028),
    ]);
    const wsSideGasketGeo = new THREE.TubeGeometry(wsSideCurve, 16, 0.011, 8, false);
    geometries.push(wsSideGasketGeo);
    fuselageGroup.add(new THREE.Mesh(wsSideGasketGeo, windowRubberMat));
  }

  // Matte black rubber Omni-Vision rear window perimeter gasket
  const omniPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const th = Math.PI * 0.5 + (u * 2 - 1) * 0.68;
    omniPts.push(new THREE.Vector3(...evalHullPoint(hullStations, 0.56, th, 0.010)));
  }
  for (let i = 1; i <= 5; i++) {
    const v = i / 5;
    const z = THREE.MathUtils.lerp(0.56, 1.08, v);
    const th = Math.PI * 0.5 + THREE.MathUtils.lerp(0.68, 0.52, v);
    omniPts.push(new THREE.Vector3(...evalHullPoint(hullStations, z, th, 0.010)));
  }
  for (let i = 1; i <= 10; i++) {
    const u = 1 - i / 10;
    const th = Math.PI * 0.5 + (u * 2 - 1) * 0.52;
    omniPts.push(new THREE.Vector3(...evalHullPoint(hullStations, 1.08, th, 0.010)));
  }
  for (let i = 1; i <= 5; i++) {
    const v = 1 - i / 5;
    const z = THREE.MathUtils.lerp(0.56, 1.08, v);
    const th = Math.PI * 0.5 - THREE.MathUtils.lerp(0.68, 0.52, v);
    omniPts.push(new THREE.Vector3(...evalHullPoint(hullStations, z, th, 0.010)));
  }
  const omniGasketGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(omniPts, true),
    48,
    0.011,
    8,
    true
  );
  geometries.push(omniGasketGeo);
  fuselageGroup.add(new THREE.Mesh(omniGasketGeo, windowRubberMat));

  // 1C. Swept NACA 0009 Vertical Stabilizer + Dorsal Fin Fillet + Balance-Horn Rudder
  // Dorsal fin sweeps cleanly from the top spine (z=2.04) directly into the vStab LE (z=3.48) with zero notch
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.lineTo(1.46, 0);
  dorsalShape.lineTo(1.46, 0.42);
  dorsalShape.lineTo(1.24, 0.34);
  dorsalShape.quadraticCurveTo(0.66, 0.12, 0, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 3,
  });
  dorsalGeo.translate(0, 0, -0.018);
  geometries.push(dorsalGeo);
  const dorsalFin = new THREE.Mesh(dorsalGeo, exteriorPaintMat);
  dorsalFin.rotation.y = -Math.PI / 2;
  dorsalFin.position.set(0, 1.56, 2.02);
  trackExteriorMesh(dorsalFin, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(dorsalFin);

  // Vertical stabilizer trailing edge aligned straight along z = 4.10 hinge line
  const vStabStations: WingSpanStation[] = [
    { spanX: 0.0, leZ: 0.0, offsetY: 0, chord: 1.06, thicknessScale: 1.1, twistRad: 0 },
    { spanX: 0.45, leZ: 0.24, offsetY: 0, chord: 0.82, thicknessScale: 1.0, twistRad: 0 },
    { spanX: 0.95, leZ: 0.50, offsetY: 0, chord: 0.56, thicknessScale: 0.92, twistRad: 0 },
    { spanX: 1.32, leZ: 0.68, offsetY: 0, chord: 0.38, thicknessScale: 0.82, twistRad: 0 },
    { spanX: 1.40, leZ: 0.72, offsetY: 0, chord: 0.34, thicknessScale: 0.55, twistRad: 0 },
  ];
  const vStabGeo = createLoftedAirfoilSurface(vStabStations, 0, 0, 0.1, 16);
  geometries.push(vStabGeo);
  const vStab = new THREE.Mesh(vStabGeo, exteriorPaintMat);
  vStab.rotation.z = Math.PI / 2;
  vStab.position.set(0, 1.54, 3.04);
  trackExteriorMesh(vStab, exteriorPaintMat, 'fuselage');
  fuselageGroup.add(vStab);

  // Articulated Rudder seated flush along z = 4.10 hinge line with Upper Balance Horn
  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(0, 1.54, 4.10);
  fuselageGroup.add(rudderPivot);
  const rudderStations: WingSpanStation[] = [
    { spanX: 0.0, leZ: -0.02, offsetY: 0, chord: 0.46, thicknessScale: 0.92, twistRad: 0 },
    { spanX: 0.65, leZ: -0.02, offsetY: 0, chord: 0.44, thicknessScale: 0.88, twistRad: 0 },
    { spanX: 1.30, leZ: -0.02, offsetY: 0, chord: 0.42, thicknessScale: 0.80, twistRad: 0 },
    { spanX: 1.44, leZ: -0.14, offsetY: 0, chord: 0.50, thicknessScale: 0.58, twistRad: 0 },
  ];
  const rudderGeo = createLoftedAirfoilSurface(rudderStations, 0, 0, 0.1, 14);
  geometries.push(rudderGeo);
  const rudderMesh = new THREE.Mesh(rudderGeo, wingPaintMat);
  rudderMesh.rotation.z = Math.PI / 2;
  trackExteriorMesh(rudderMesh, wingPaintMat, 'fuselage');
  rudderPivot.add(rudderMesh);

  // Matching executive carbon/silver trim accent band along upper rudder balance horn
  const rudderAccentGeo = new THREE.BoxGeometry(0.048, 0.14, 0.42);
  geometries.push(rudderAccentGeo);
  const rudderAccent = new THREE.Mesh(rudderAccentGeo, carbonTrimMat);
  rudderAccent.position.set(0, 1.24, 0.18);
  trackExteriorMesh(rudderAccent, carbonTrimMat, 'fuselage');
  rudderPivot.add(rudderAccent);

  // Anti-Collision Tail Beacon (Red Strobe) seated flush atop vertical fin tip
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  materials.push(beaconMat);
  const beaconBaseGeo = new THREE.CylinderGeometry(0.04, 0.048, 0.036, 18);
  const beaconLensGeo = new THREE.SphereGeometry(0.036, 18, 14);
  geometries.push(beaconBaseGeo, beaconLensGeo);
  const beaconBase = new THREE.Mesh(beaconBaseGeo, darkMetalMat);
  beaconBase.position.set(0, 2.95, 3.92);
  const beaconMesh = new THREE.Mesh(beaconLensGeo, beaconMat);
  beaconMesh.position.set(0, 2.98, 3.92);
  fuselageGroup.add(beaconBase, beaconMesh);

  // 1D. Symmetrical Airfoil Horizontal Stabilizer (straight TE at z = 4.18) + Articulated Elevator
  const hStabStations: WingSpanStation[] = [
    { spanX: 0.0, leZ: 0.0, offsetY: 0, chord: 0.66, thicknessScale: 1.0, twistRad: 0 },
    { spanX: 1.20, leZ: 0.08, offsetY: 0, chord: 0.58, thicknessScale: 0.92, twistRad: 0 },
    { spanX: 1.64, leZ: 0.16, offsetY: 0, chord: 0.50, thicknessScale: 0.78, twistRad: 0 },
    { spanX: 1.74, leZ: 0.24, offsetY: 0, chord: 0.34, thicknessScale: 0.45, twistRad: 0 },
  ];
  const hStabHalfGeo = createLoftedAirfoilSurface(hStabStations, 0, 0, 0.1, 16);
  geometries.push(hStabHalfGeo);
  for (const side of [-1, 1] as const) {
    const hs = new THREE.Mesh(hStabHalfGeo, wingPaintMat);
    if (side === -1) hs.scale.x = -1;
    hs.position.set(0, 1.5, 3.52);
    trackExteriorMesh(hs, wingPaintMat, 'fuselage');
    fuselageGroup.add(hs);
  }

  const elevatorPivot = new THREE.Group();
  elevatorPivot.position.set(0, 1.5, 4.18);
  fuselageGroup.add(elevatorPivot);
  const elevStations: WingSpanStation[] = [
    { spanX: 0.07, leZ: -0.02, offsetY: 0, chord: 0.38, thicknessScale: 0.92, twistRad: 0 },
    { spanX: 1.62, leZ: -0.02, offsetY: 0, chord: 0.34, thicknessScale: 0.82, twistRad: 0 },
    { spanX: 1.72, leZ: 0.02, offsetY: 0, chord: 0.24, thicknessScale: 0.52, twistRad: 0 },
  ];
  const elevHalfGeo = createLoftedAirfoilSurface(elevStations, 0, 0, 0.1, 12);
  geometries.push(elevHalfGeo);
  for (const side of [-1, 1] as const) {
    const elMesh = new THREE.Mesh(elevHalfGeo, wingPaintMat);
    if (side === -1) elMesh.scale.x = -1;
    trackExteriorMesh(elMesh, wingPaintMat, 'fuselage');
    elevatorPivot.add(elMesh);

    // Subtle executive trim tip accent on outboard elevator tips
    const elTipGeo = new THREE.BoxGeometry(0.16, 0.036, 0.28);
    geometries.push(elTipGeo);
    const elTip = new THREE.Mesh(elTipGeo, carbonTrimMat);
    elTip.position.set(side * 1.56, 0, 0.14);
    trackExteriorMesh(elTip, carbonTrimMat, 'fuselage');
    elevatorPivot.add(elTip);
  }

  // Tailcone Tie-Down Ring mounted beneath aft tailcone fuselage
  const tailTieGeo = new THREE.TorusGeometry(0.026, 0.0055, 8, 16);
  geometries.push(tailTieGeo);
  const tailTieRing = new THREE.Mesh(tailTieGeo, darkMetalMat);
  tailTieRing.position.set(0, 1.38, 4.18);
  tailTieRing.rotation.y = Math.PI / 2;
  fuselageGroup.add(tailTieRing);

  // Twin Roof VHF Com Antennas, GPS Dome & Belly Transponder Blade
  const vhfWhipGeo = new THREE.CylinderGeometry(0.004, 0.009, 0.62, 10);
  const gpsDomeGeo = new THREE.SphereGeometry(0.065, 18, 12);
  const xpdrBladeGeo = new THREE.BoxGeometry(0.008, 0.14, 0.05);
  geometries.push(vhfWhipGeo, gpsDomeGeo, xpdrBladeGeo);

  for (const ax of [-0.14, 0.14]) {
    const whip = new THREE.Mesh(vhfWhipGeo, darkMetalMat);
    whip.position.set(ax, 2.38, 0.18);
    whip.rotation.x = -0.32;
    whip.rotation.z = ax < 0 ? 0.18 : -0.18;
    fuselageGroup.add(whip);
  }
  const gpsDome = new THREE.Mesh(gpsDomeGeo, exteriorPaintMat);
  gpsDome.scale.set(1.0, 0.38, 1.35);
  gpsDome.position.set(0, 2.18, -0.35);
  fuselageGroup.add(gpsDome);

  const xpdrBlade = new THREE.Mesh(xpdrBladeGeo, darkMetalMat);
  xpdrBlade.position.set(0, 0.84, -0.45);
  fuselageGroup.add(xpdrBlade);

  // 1F. Hinged Compound-Curved Left & Right Cabin Doors (flush contoured skin + curved glass)
  const makeDoor = (side: -1 | 1) => {
    const hingePos = evalHullPoint(hullStations, -1.03, makeSideAngle(side, 0.0), 0);
    const hinge = new THREE.Group();
    hinge.position.set(hingePos[0], hingePos[1], hingePos[2]);
    fuselageGroup.add(hinge);

    const [dl0, dl1] = makeSideRange(side, -0.26, 0.19);
    const lowerDoorGeo = createContouredHullPatch(hullStations, -1.03, -0.05, dl0, dl1, {
      zSteps: 12,
      thetaSteps: 10,
      thickness: 0.040,
      pivot: hingePos,
    });
    const [ds0, ds1] = makeSideRange(side, -0.045, 0.055);
    const stripeGeo = createContouredHullPatch(hullStations, -1.03, -0.05, ds0, ds1, {
      zSteps: 12,
      thetaSteps: 6,
      radialOffset: 0.005,
      pivot: hingePos,
    });
    const [dsl0, dsl1] = makeSideRange(side, 0.055, 0.095);
    const silverGeo = createContouredHullPatch(hullStations, -1.03, -0.05, dsl0, dsl1, {
      zSteps: 12,
      thetaSteps: 4,
      radialOffset: 0.005,
      pivot: hingePos,
    });
    const [dt0, dt1] = makeSideRange(side, 0.72, 0.80);
    const frameTopGeo = createContouredHullPatch(hullStations, -1.03, -0.05, dt0, dt1, {
      zSteps: 10,
      thetaSteps: 5,
      thickness: 0.038,
      pivot: hingePos,
    });
    const [df0, df1] = makeSideRange(side, 0.17, 0.80);
    const frameFrontGeo = createContouredHullPatch(hullStations, -1.03, -0.96, df0, df1, {
      zSteps: 4,
      thetaSteps: 10,
      thickness: 0.038,
      pivot: hingePos,
    });
    const frameBackGeo = createContouredHullPatch(hullStations, -0.12, -0.05, df0, df1, {
      zSteps: 4,
      thetaSteps: 10,
      thickness: 0.038,
      pivot: hingePos,
    });
    const [dg0, dg1] = makeSideRange(side, 0.18, 0.74);
    const doorGlassGeo = createContouredHullPatch(hullStations, -0.97, -0.11, dg0, dg1, {
      zSteps: 10,
      thetaSteps: 10,
      radialOffset: -0.014,
      pivot: hingePos,
    });
    const handleGeo = new THREE.CapsuleGeometry(0.011, 0.11, 6, 12);
    geometries.push(
      lowerDoorGeo,
      stripeGeo,
      silverGeo,
      frameTopGeo,
      frameBackGeo,
      frameFrontGeo,
      doorGlassGeo,
      handleGeo
    );

    const lowerPanel = new THREE.Mesh(lowerDoorGeo, exteriorPaintMat);
    trackExteriorMesh(lowerPanel, exteriorPaintMat, 'fuselage');
    hinge.add(lowerPanel);

    const doorStripe = new THREE.Mesh(stripeGeo, carbonTrimMat);
    trackExteriorMesh(doorStripe, carbonTrimMat, 'fuselage');
    hinge.add(doorStripe);

    const doorSilver = new THREE.Mesh(silverGeo, silverStripeMat);
    trackExteriorMesh(doorSilver, silverStripeMat, 'fuselage');
    hinge.add(doorSilver);

    const topBar = new THREE.Mesh(frameTopGeo, exteriorPaintMat);
    trackExteriorMesh(topBar, exteriorPaintMat, 'fuselage');
    hinge.add(topBar);

    const backBar = new THREE.Mesh(frameBackGeo, exteriorPaintMat);
    trackExteriorMesh(backBar, exteriorPaintMat, 'fuselage');
    hinge.add(backBar);

    const frontBar = new THREE.Mesh(frameFrontGeo, exteriorPaintMat);
    trackExteriorMesh(frontBar, exteriorPaintMat, 'fuselage');
    hinge.add(frontBar);

    const dGlass = new THREE.Mesh(doorGlassGeo, glassMat);
    dGlass.renderOrder = 3;
    hinge.add(dGlass);

    // Matte black rubber door window perimeter gasket (moves with door hinge)
    const dwPts: THREE.Vector3[] = [];
    const dwBot = makeSideAngle(side, 0.185);
    const dwTop = makeSideAngle(side, 0.735);
    const addDwPt = (z: number, th: number) => {
      const p = evalHullPoint(hullStations, z, th, -0.002);
      dwPts.push(new THREE.Vector3(p[0] - hingePos[0], p[1] - hingePos[1], p[2] - hingePos[2]));
    };
    for (let i = 0; i <= 6; i++) addDwPt(THREE.MathUtils.lerp(-0.96, -0.12, i / 6), dwBot);
    for (let i = 1; i <= 5; i++) addDwPt(-0.12, THREE.MathUtils.lerp(dwBot, dwTop, i / 5));
    for (let i = 1; i <= 6; i++) addDwPt(THREE.MathUtils.lerp(-0.12, -0.96, i / 6), dwTop);
    for (let i = 1; i <= 5; i++) addDwPt(-0.96, THREE.MathUtils.lerp(dwTop, dwBot, i / 5));
    const dwGasketGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(dwPts, true),
      44,
      0.010,
      8,
      true
    );
    geometries.push(dwGasketGeo);
    hinge.add(new THREE.Mesh(dwGasketGeo, windowRubberMat));

    const latchPt = evalHullPoint(hullStations, -0.24, makeSideAngle(side, 0.01), 0.014);
    const handle = new THREE.Mesh(handleGeo, chromeMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(
      latchPt[0] - hingePos[0],
      latchPt[1] - hingePos[1],
      latchPt[2] - hingePos[2]
    );
    hinge.add(handle);

    const isLeft = side === -1;
    registerTarget(
      lowerPanel,
      isLeft ? 'Left Cabin Door' : 'Right Cabin Door',
      'Toggle door',
      () => {
        onPlayClick();
        if (isLeft) {
          sim.updateInspection({ leftDoorOpen: !sim.state.inspection.leftDoorOpen });
        } else {
          sim.updateInspection({ rightDoorOpen: !sim.state.inspection.rightDoorOpen });
        }
      },
      'fuselage'
    );

    return hinge;
  };
  const leftDoorHinge = makeDoor(-1);
  const rightDoorHinge = makeDoor(1);

  // =========================================================================
  // 2. SCULPTED LOFTED SPLIT ENGINE COWLING (Organic Nosebowl + Twin Intakes)
  // =========================================================================
  const cowlingGroup = groups.cowling;

  // Smooth C172S nose cowling loft stations matching firewall station z=-1.68 seamlessly
  const cowlStations: LoftStation[] = [
    { z: -3.05, cy: 1.38, rx: 0.21, ryTop: 0.19, ryBot: 0.21, powerTop: 2.1, powerBot: 2.1 },
    { z: -2.97, cy: 1.38, rx: 0.36, ryTop: 0.27, ryBot: 0.32, powerTop: 2.5, powerBot: 2.4 },
    { z: -2.82, cy: 1.37, rx: 0.46, ryTop: 0.33, ryBot: 0.38, powerTop: 2.8, powerBot: 2.7 },
    { z: -2.55, cy: 1.36, rx: 0.515, ryTop: 0.37, ryBot: 0.41, powerTop: 3.0, powerBot: 2.9 },
    { z: -2.12, cy: 1.355, rx: 0.548, ryTop: 0.41, ryBot: 0.425, powerTop: 3.1, powerBot: 3.0 },
    { z: -1.68, cy: 1.35, rx: 0.560, ryTop: 0.43, ryBot: 0.43, powerTop: 3.1, powerBot: 3.0 },
  ];

  const upperCowlGroup = new THREE.Group();
  cowlingGroup.add(upperCowlGroup);

  // Upper split shell (0 to PI) with DoubleSide so opening cowling reveals solid inner wall
  const upperCowlGeo = createPartialLoftShell(cowlStations, -0.04, Math.PI + 0.04, 40);
  geometries.push(upperCowlGeo);
  const upperCowl = new THREE.Mesh(upperCowlGeo, upperCowlMat);
  trackExteriorMesh(upperCowl, upperCowlMat, 'cowling');
  upperCowlGroup.add(upperCowl);

  // Sculpted recessed twin IO-360 forward cooling air intake bezels & grilles
  const intakeRimGeo = new THREE.TorusGeometry(0.085, 0.014, 12, 24);
  const intakeDarkGeo = new THREE.CircleGeometry(0.08, 20);
  const oilDoorGeo = new THREE.BoxGeometry(0.015, 0.13, 0.16);
  geometries.push(intakeRimGeo, intakeDarkGeo, oilDoorGeo);

  for (const ix of [-0.23, 0.23]) {
    const rim = new THREE.Mesh(intakeRimGeo, darkMetalMat);
    rim.scale.set(1.25, 0.72, 1.0);
    rim.position.set(ix, 1.44, -2.99);
    upperCowlGroup.add(rim);

    const hole = new THREE.Mesh(intakeDarkGeo, panelMat);
    hole.scale.set(1.22, 0.7, 1.0);
    hole.rotation.y = Math.PI;
    hole.position.set(ix, 1.44, -2.995);
    upperCowlGroup.add(hole);
  }

  // Right-side oil dipstick inspection door contoured flush onto upper cowling curve
  const oilDoor = new THREE.Mesh(oilDoorGeo, silverStripeMat);
  oilDoor.scale.set(0.55, 1.0, 1.0);
  oilDoor.position.set(0.488, 1.55, -2.16);
  oilDoor.rotation.z = 0.36;
  upperCowlGroup.add(oilDoor);

  const lowerCowlGroup = new THREE.Group();
  cowlingGroup.add(lowerCowlGroup);

  // Lower split shell (-PI to 0) in deep executive carbon-graphite finish
  const lowerCowlGeo = createPartialLoftShell(cowlStations, -Math.PI, 0, 40);
  geometries.push(lowerCowlGeo);
  const lowerCowl = new THREE.Mesh(lowerCowlGeo, lowerCowlMat);
  trackExteriorMesh(lowerCowl, lowerCowlMat, 'cowling');
  lowerCowlGroup.add(lowerCowl);

  // Smooth lofted aerodynamic lower chin air filter scoop & nose-gear fairing boot
  const chinScoopStations: LoftStation[] = [
    { z: -2.96, cy: 1.05, rx: 0.11, ryTop: 0.04, ryBot: 0.045, powerTop: 2.4, powerBot: 2.4 },
    { z: -2.84, cy: 1.03, rx: 0.13, ryTop: 0.045, ryBot: 0.055, powerTop: 2.5, powerBot: 2.5 },
    { z: -2.62, cy: 1.02, rx: 0.10, ryTop: 0.035, ryBot: 0.04, powerTop: 2.2, powerBot: 2.2 },
    { z: -2.44, cy: 1.03, rx: 0.04, ryTop: 0.02, ryBot: 0.02, powerTop: 2.0, powerBot: 2.0 },
  ];
  const chinScoopGeo = createLoftedShell(chinScoopStations, 20, true, true);
  geometries.push(chinScoopGeo);
  const chinScoop = new THREE.Mesh(chinScoopGeo, darkMetalMat);
  lowerCowlGroup.add(chinScoop);

  registerTarget(
    upperCowl,
    'Upper Engine Cowling',
    'Toggle cowling',
    () => {
      onPlayClick();
      sim.updateInspection({ cowlingOpen: !sim.state.inspection.cowlingOpen });
    },
    'cowling'
  );

  // =========================================================================
  // 3. TAPERED NACA 2412 HIGH WINGS, HOERNER TIPS, STREAMLINED STRUTS & FLUSH CONTROLS
  // =========================================================================
  const wingsGroup = groups.wings;

  // Authentic Cessna 172S 11.00 m wingspan (5.50 m half-span):
  // Wing loft terminates cleanly along the 80% chord flap/aileron hinge spar (x=0.62..4.98)
  // so hinged airfoil flaps and Frise ailerons seat 100% flush into the trailing edge.
  const wingStations: WingSpanStation[] = [
    { spanX: 0.0, leZ: 0.0, offsetY: 0.0, chord: 1.52, thicknessScale: 1.04, twistRad: 0.015 },
    { spanX: 0.58, leZ: 0.0, offsetY: 0.008, chord: 1.52, thicknessScale: 1.03, twistRad: 0.014 },
    { spanX: 0.64, leZ: 0.0, offsetY: 0.010, chord: 1.24, thicknessScale: 1.18, twistRad: 0.012 },
    { spanX: 1.60, leZ: 0.0, offsetY: 0.036, chord: 1.24, thicknessScale: 1.16, twistRad: 0.010 },
    { spanX: 2.55, leZ: 0.0, offsetY: 0.062, chord: 1.24, thicknessScale: 1.14, twistRad: 0.008 },
    { spanX: 3.35, leZ: 0.05, offsetY: 0.086, chord: 1.12, thicknessScale: 1.10, twistRad: 0.0 },
    { spanX: 4.15, leZ: 0.10, offsetY: 0.111, chord: 1.00, thicknessScale: 1.04, twistRad: -0.012 },
    { spanX: 4.95, leZ: 0.15, offsetY: 0.135, chord: 0.89, thicknessScale: 0.98, twistRad: -0.022 },
    { spanX: 5.02, leZ: 0.155, offsetY: 0.137, chord: 1.11, thicknessScale: 0.84, twistRad: -0.026 },
    { spanX: 5.28, leZ: 0.19, offsetY: 0.145, chord: 1.04, thicknessScale: 0.76, twistRad: -0.03 },
    { spanX: 5.44, leZ: 0.25, offsetY: 0.125, chord: 0.86, thicknessScale: 0.55, twistRad: -0.03 },
    { spanX: 5.52, leZ: 0.34, offsetY: 0.095, chord: 0.56, thicknessScale: 0.28, twistRad: -0.03 },
  ];
  const wingHalfGeo = createLoftedAirfoilSurface(wingStations, 0.02, 0.4, 0.12, 24);
  geometries.push(wingHalfGeo);

  // Streamlined teardrop airfoil wing strut oriented chordwise along Z (into the airflow)
  const strutShape = new THREE.Shape();
  strutShape.moveTo(0, -0.018);
  strutShape.quadraticCurveTo(0.055, -0.018, 0.055, 0);
  strutShape.quadraticCurveTo(0.055, 0.018, 0, 0.018);
  strutShape.quadraticCurveTo(-0.075, 0.014, -0.085, 0);
  strutShape.quadraticCurveTo(-0.075, -0.014, 0, -0.018);
  const strutGeo = new THREE.ExtrudeGeometry(strutShape, {
    depth: 2.25,
    bevelEnabled: false,
  });
  strutGeo.rotateX(Math.PI / 2);
  strutGeo.rotateY(Math.PI / 2);
  strutGeo.translate(0, 1.125, 0);
  geometries.push(strutGeo);

  // Tapered airfoil-section Slotted Flap (span 1.90 m, chord 0.30 m)
  const flapStations: WingSpanStation[] = [
    { spanX: -0.95, leZ: -0.02, offsetY: 0, chord: 0.30, thicknessScale: 0.9, twistRad: 0 },
    { spanX: 0.95, leZ: -0.02, offsetY: 0, chord: 0.30, thicknessScale: 0.9, twistRad: 0 },
  ];
  const flapGeo = createLoftedAirfoilSurface(flapStations, 0.015, 0.35, 0.17, 12);

  // Tapered airfoil-section Frise Aileron (span 2.34 m, tapers from 0.28 m inboard to 0.24 m outboard)
  const aileronStations: WingSpanStation[] = [
    { spanX: -1.17, leZ: -0.02, offsetY: 0, chord: 0.28, thicknessScale: 0.88, twistRad: 0 },
    { spanX: 0.0, leZ: -0.02, offsetY: 0, chord: 0.26, thicknessScale: 0.86, twistRad: 0 },
    { spanX: 1.17, leZ: -0.02, offsetY: 0, chord: 0.24, thicknessScale: 0.82, twistRad: 0 },
  ];
  const aileronGeo = createLoftedAirfoilSurface(aileronStations, 0.01, 0.35, 0.16, 12);

  const cuffGeo = new THREE.CylinderGeometry(0.05, 0.074, 0.18, 16);
  const fuelCapGeo = new THREE.CylinderGeometry(0.042, 0.045, 0.018, 20);
  const tieRingGeo = new THREE.TorusGeometry(0.024, 0.005, 8, 16);
  const hingeBracketGeo = new THREE.BoxGeometry(0.018, 0.032, 0.09);
  const tipLensGeo = new THREE.SphereGeometry(0.065, 16, 14);
  geometries.push(
    cuffGeo,
    fuelCapGeo,
    tieRingGeo,
    flapGeo,
    aileronGeo,
    hingeBracketGeo,
    tipLensGeo
  );

  const flapPivots: THREE.Group[] = [];
  const aileronPivots: THREE.Group[] = [];

  const navRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const navGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const landingLampMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfef9c3,
    emissiveIntensity: 0.12,
    roughness: 0.1,
  });
  materials.push(navRedMat, navGreenMat, landingLampMat);

  for (const side of [-1, 1] as const) {
    const wingSub = new THREE.Group();
    wingSub.position.set(0, 2.08, -0.96);
    wingsGroup.add(wingSub);

    const wingMesh = new THREE.Mesh(wingHalfGeo, wingPaintMat);
    if (side === -1) {
      wingMesh.scale.x = -1;
    }
    trackExteriorMesh(wingMesh, wingPaintMat, 'wings');
    wingSub.add(wingMesh);

    // Exact wing strut vector: fuselage lower sill (x=±0.56, y=-1.16) to mid-wing spar (x=±2.48, y=0.01)
    const strut = new THREE.Mesh(strutGeo, wingPaintMat);
    strut.position.set(side * 1.52, -0.575, 0.52);
    strut.rotation.z = -side * 1.0235;
    trackExteriorMesh(strut, wingPaintMat, 'wings');
    wingSub.add(strut);

    // Upper & lower aerodynamic strut cuff fairings aligned strictly along strut axis
    const upperCuff = new THREE.Mesh(cuffGeo, carbonTrimMat);
    upperCuff.position.set(side * 2.41, -0.03, 0.52);
    upperCuff.rotation.z = -side * 1.0235;
    wingSub.add(upperCuff);

    const lowerCuff = new THREE.Mesh(cuffGeo, carbonTrimMat);
    lowerCuff.position.set(side * 0.62, -1.12, 0.52);
    lowerCuff.rotation.z = -side * 1.0235;
    wingSub.add(lowerCuff);

    // Top wing 100LL fuel filler cap seated flush on upper airfoil camber
    const fuelCap = new THREE.Mesh(fuelCapGeo, chromeMat);
    fuelCap.position.set(side * 1.68, 0.155, 0.44);
    wingSub.add(fuelCap);

    // Under-wing tie-down ring attached cleanly beneath strut spar pick-up
    const tieRing = new THREE.Mesh(tieRingGeo, darkMetalMat);
    tieRing.position.set(side * 2.52, -0.02, 0.52);
    wingSub.add(tieRing);

    // Hinged Slotted Wing Flap seated flush in inboard cove (x = 0.65..2.55, z = 1.24..1.52)
    const flapMount = new THREE.Group();
    flapMount.position.set(side * 1.60, 0.036, 1.24);
    flapMount.rotation.z = side * 0.0273;
    wingSub.add(flapMount);

    const flapPivot = new THREE.Group();
    flapMount.add(flapPivot);
    const flapMesh = new THREE.Mesh(flapGeo, wingPaintMat);
    trackExteriorMesh(flapMesh, wingPaintMat, 'wings');
    flapPivot.add(flapMesh);
    flapPivots.push(flapPivot);

    // Slotted Fowler flap track brackets extending aft beneath wing cove
    const flapTrackGeo = new THREE.BoxGeometry(0.018, 0.042, 0.22);
    geometries.push(flapTrackGeo);
    for (const fx of [-0.68, 0.0, 0.68]) {
      const brk = new THREE.Mesh(flapTrackGeo, darkMetalMat);
      brk.position.set(fx, -0.036, 0.045);
      brk.rotation.x = 0.14;
      flapMount.add(brk);
    }

    // Hinged Frise Aileron seated 100% flush along swept & dihedral outboard wing hinge spar
    // Right wing hinge line: (2.60, 0.064, 1.23) -> (4.94, 0.134, 1.03)
    const ailMount = new THREE.Group();
    ailMount.position.set(side * 3.77, 0.099, 1.13);
    ailMount.rotation.order = 'YXZ';
    ailMount.rotation.y = side * 0.085;
    ailMount.rotation.z = side * 0.030;
    wingSub.add(ailMount);

    const ailPivot = new THREE.Group();
    ailMount.add(ailPivot);
    const ailMesh = new THREE.Mesh(aileronGeo, carbonTrimMat);
    if (side === -1) {
      ailMesh.scale.x = -1;
    }
    trackExteriorMesh(ailMesh, carbonTrimMat, 'wings');
    ailPivot.add(ailMesh);
    aileronPivots.push(ailPivot);

    // Aileron hinge brackets
    for (const ax of [-0.85, 0.0, 0.85]) {
      const brk = new THREE.Mesh(hingeBracketGeo, darkMetalMat);
      brk.position.set(ax, -0.015, -0.01);
      ailMount.add(brk);
    }

    // Wingtip Navigation & Strobe Light Lens flush with Hoerner wingtip fairing
    const tipLight = new THREE.Mesh(tipLensGeo, side === -1 ? navRedMat : navGreenMat);
    tipLight.scale.set(0.62, 0.5, 1.35);
    tipLight.position.set(side * 5.47, 0.115, 0.48);
    wingSub.add(tipLight);

    registerTarget(
      wingMesh,
      side === -1 ? 'Left Wing (NACA 2412)' : 'Right Wing (NACA 2412)',
      'Inspect wing',
      () => {
        onPlayClick();
        sim.updateInspection({ selectedComponentId: 'wings' });
      },
      'wings'
    );
  }

  // Left Wing Pitot Tube + Dual Recessed Landing & Taxi LED Lamps seated flush into wing
  const pitotStemGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.14, 12);
  const pitotTubeGeo = new THREE.CylinderGeometry(0.006, 0.007, 0.24, 12);
  const lampBezelGeo = new THREE.CylinderGeometry(0.054, 0.062, 0.04, 20);
  const lampLensGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.02, 20);
  geometries.push(pitotStemGeo, pitotTubeGeo, lampBezelGeo, lampLensGeo);

  const pitotStem = new THREE.Mesh(pitotStemGeo, chromeMat);
  pitotStem.position.set(-2.38, 2.02, -0.58);
  const pitotTube = new THREE.Mesh(pitotTubeGeo, chromeMat);
  pitotTube.rotation.x = Math.PI / 2;
  pitotTube.position.set(-2.38, 1.95, -0.68);
  wingsGroup.add(pitotStem, pitotTube);

  for (const lx of [-2.18, -2.34]) {
    const bezel = new THREE.Mesh(lampBezelGeo, darkMetalMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(lx, 2.135, -0.955);
    const lens = new THREE.Mesh(lampLensGeo, landingLampMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 2.135, -0.968);
    wingsGroup.add(bezel, lens);
  }

  // Left Wing Leading-Edge 3D Stall-Warning Vane (mounting bezel + angled pneumatic/reed vane)
  const stallPlateGeo = new THREE.BoxGeometry(0.052, 0.044, 0.010);
  const stallVaneGeo = new THREE.BoxGeometry(0.008, 0.018, 0.036);
  geometries.push(stallPlateGeo, stallVaneGeo);
  const stallPlate = new THREE.Mesh(stallPlateGeo, chromeMat);
  stallPlate.position.set(-1.76, 2.118, -0.962);
  const stallVane = new THREE.Mesh(stallVaneGeo, darkMetalMat);
  stallVane.position.set(-1.76, 2.112, -0.980);
  stallVane.rotation.x = 0.28;
  wingsGroup.add(stallPlate, stallVane);

  // =========================================================================
  // 4. ENGINE ASSEMBLY (LYCOMING IO-360-L2A + TWISTED MCCAULEY 75" PROPELLER)
  // =========================================================================
  const engineRig = buildEngineAssembly(textures);
  engineRig.root.position.set(0, 1.38, -2.52);
  groups.engine.add(engineRig.root);

  registerTarget(
    engineRig.propellerGroup,
    'McCauley 75" Propeller',
    'Inspect propeller',
    () => {
      onPlayClick();
      sim.updateInspection({ selectedComponentId: 'propeller' });
    },
    'propeller'
  );

  // =========================================================================
  // 5. INTERNAL INTEGRAL WING FUEL TANKS (Live 100LL Fluid Mesh)
  // =========================================================================
  const fuelTanksGroup = groups.fuelTanks;
  const tankShellMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.38,
    metalness: 0.52,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const avgasFluidMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.22,
    metalness: 0.1,
  });
  const fuelLineMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.35,
    metalness: 0.55,
  });
  materials.push(tankShellMat, avgasFluidMat, fuelLineMat);

  const tankShellGeo = new THREE.BoxGeometry(1.72, 0.16, 0.66);
  const fuelFluidGeo = new THREE.BoxGeometry(1.66, 0.13, 0.60);
  const fuelLineGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.15, 12);
  geometries.push(tankShellGeo, fuelFluidGeo, fuelLineGeo);

  const leftFuelFluid = new THREE.Mesh(fuelFluidGeo, avgasFluidMat);
  const rightFuelFluid = new THREE.Mesh(fuelFluidGeo, avgasFluidMat);

  for (const side of [-1, 1] as const) {
    const tankBox = new THREE.Mesh(tankShellGeo, tankShellMat);
    tankBox.position.set(side * 1.62, 2.15, -0.44);
    tankBox.renderOrder = 1;
    fuelTanksGroup.add(tankBox);

    const fluid = side === -1 ? leftFuelFluid : rightFuelFluid;
    fluid.position.set(side * 1.62, 2.14, -0.44);
    fluid.renderOrder = 1;
    fuelTanksGroup.add(fluid);

    const line = new THREE.Mesh(fuelLineGeo, fuelLineMat);
    line.position.set(side * 0.56, 1.48, -0.44);
    fuelTanksGroup.add(line);

    registerTarget(
      tankBox,
      side === -1 ? 'Left Wing Fuel Tank' : 'Right Wing Fuel Tank',
      'Inspect fuel tank',
      () => {
        onPlayClick();
        sim.updateInspection({ selectedComponentId: 'fuelTanks' });
      },
      'fuelTanks'
    );
  }

  // =========================================================================
  // 6. INTERNAL 28V ELECTRICAL BAY (Main Battery, Standby Battery, Bus Bars)
  // =========================================================================
  const elecGroup = groups.electrical;
  const batteryMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.5,
    metalness: 0.25,
  });
  const copperBusMat = new THREE.MeshStandardMaterial({
    color: 0xc27834,
    roughness: 0.25,
    metalness: 0.9,
  });
  const harnessMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.45,
    metalness: 0.2,
  });
  materials.push(batteryMat, copperBusMat, harnessMat);

  const mainBattGeo = new THREE.BoxGeometry(0.24, 0.2, 0.18);
  const stbyBattGeo = new THREE.BoxGeometry(0.16, 0.14, 0.12);
  const busBarGeo = new THREE.BoxGeometry(0.76, 0.04, 0.04);
  const cableGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.92, 12);
  geometries.push(mainBattGeo, stbyBattGeo, busBarGeo, cableGeo);

  const mainBatt = new THREE.Mesh(mainBattGeo, batteryMat);
  mainBatt.position.set(-0.34, 1.24, -1.84);
  elecGroup.add(mainBatt);

  const stbyBatt = new THREE.Mesh(stbyBattGeo, batteryMat);
  stbyBatt.position.set(0.28, 1.46, -1.52);
  elecGroup.add(stbyBatt);

  const busBar = new THREE.Mesh(busBarGeo, copperBusMat);
  busBar.position.set(0, 1.28, -1.46);
  elecGroup.add(busBar);

  const cable = new THREE.Mesh(cableGeo, harnessMat);
  cable.rotation.x = Math.PI / 2;
  cable.position.set(-0.28, 1.24, -2.22);
  elecGroup.add(cable);

  registerTarget(
    mainBatt,
    '24V Main Battery & Bus',
    'Inspect electrical',
    () => {
      onPlayClick();
      sim.updateInspection({ selectedComponentId: 'electrical' });
    },
    'electrical'
  );

  // =========================================================================
  // 7. HIGH-DETAIL TRICYCLE LANDING GEAR (Lofted Wheel Pants, Brakes, Torque Links)
  // =========================================================================
  const gearGroup = groups.landingGear;

  // High-segment grooved tire + rim + ventilated brake rotor + caliper
  const tireGeo = new THREE.TorusGeometry(0.178, 0.087, 20, 36);
  const hubGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.12, 24);
  const rotorGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.016, 24);
  const caliperGeo = new THREE.BoxGeometry(0.04, 0.075, 0.065);
  geometries.push(tireGeo, hubGeo, rotorGeo, caliperGeo);

  // Smooth open-bottom aerodynamic teardrop fiberglass wheel pant + dark interior wheel-well cavity
  // Sized cleanly around tire radius (0.265 m) so upper crown clears tire top and lower arch opens around contact patch
  const pantStations: LoftStation[] = [
    { z: -0.45, cy: 0.05, rx: 0.012, ryTop: 0.014, ryBot: 0.012, powerTop: 2.0, powerBot: 2.0 },
    { z: -0.37, cy: 0.055, rx: 0.115, ryTop: 0.135, ryBot: 0.095, powerTop: 2.2, powerBot: 2.0 },
    { z: -0.18, cy: 0.055, rx: 0.158, ryTop: 0.232, ryBot: 0.135, powerTop: 2.3, powerBot: 2.2 },
    { z: 0.04, cy: 0.058, rx: 0.162, ryTop: 0.238, ryBot: 0.135, powerTop: 2.3, powerBot: 2.2 },
    { z: 0.26, cy: 0.058, rx: 0.128, ryTop: 0.185, ryBot: 0.105, powerTop: 2.2, powerBot: 2.0 },
    { z: 0.54, cy: 0.055, rx: 0.048, ryTop: 0.072, ryBot: 0.045, powerTop: 2.0, powerBot: 2.0 },
    { z: 0.64, cy: 0.052, rx: 0.010, ryTop: 0.014, ryBot: 0.010, powerTop: 2.0, powerBot: 2.0 },
  ];
  const { outer: wheelPantGeo, innerCavity: wheelPantCavityGeo } = createOpenWheelPantGeometries(
    pantStations,
    32
  );
  geometries.push(wheelPantGeo, wheelPantCavityGeo);

  const buildWheel = (x: number, y: number, z: number, scale = 1.0) => {
    const wGrp = new THREE.Group();
    wGrp.position.set(x, y, z);

    const tire = new THREE.Mesh(tireGeo, rubberTireMat);
    tire.rotation.y = Math.PI / 2;
    tire.scale.setScalar(scale);
    tire.castShadow = true;
    wGrp.add(tire);

    const hub = new THREE.Mesh(hubGeo, chromeMat);
    hub.rotation.z = Math.PI / 2;
    hub.scale.setScalar(scale);
    wGrp.add(hub);

    const rotor = new THREE.Mesh(rotorGeo, chromeMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.set(x < 0 ? 0.065 * scale : -0.065 * scale, 0, 0);
    rotor.scale.setScalar(scale);
    wGrp.add(rotor);

    const caliper = new THREE.Mesh(caliperGeo, darkMetalMat);
    caliper.position.set(x < 0 ? 0.065 * scale : -0.065 * scale, 0.05 * scale, 0.07 * scale);
    wGrp.add(caliper);

    const fairing = new THREE.Mesh(wheelPantGeo, exteriorPaintMat);
    fairing.scale.setScalar(scale);
    trackExteriorMesh(fairing, exteriorPaintMat, 'landingGear');
    wGrp.add(fairing);

    const cavity = new THREE.Mesh(wheelPantCavityGeo, wheelWellMat);
    cavity.scale.setScalar(scale);
    wGrp.add(cavity);

    registerTarget(
      fairing,
      'Tricycle Landing Gear',
      'Inspect gear',
      () => {
        onPlayClick();
        sim.updateInspection({ selectedComponentId: 'landingGear' });
      },
      'landingGear'
    );
    gearGroup.add(wGrp);
  };

  // Nose Wheel (grounded flush on Y = 0: outer radius 0.265 * 0.88 = 0.2332)
  buildWheel(0, 0.233, -2.02, 0.88);

  // Detailed Nose Oleo Strut + Chrome Damper Piston + Articulated Scissor Torque Links + Fork + Tow Lugs
  const outerStrutGeo = new THREE.CylinderGeometry(0.044, 0.04, 0.56, 20);
  const oleoPistonGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.34, 20);
  const forkLegGeo = new THREE.BoxGeometry(0.028, 0.24, 0.048);
  const linkGeo = new THREE.BoxGeometry(0.024, 0.14, 0.024);
  const towLugGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.06, 12);
  geometries.push(outerStrutGeo, oleoPistonGeo, forkLegGeo, linkGeo, towLugGeo);

  const noseUpper = new THREE.Mesh(outerStrutGeo, wingPaintMat);
  noseUpper.position.set(0, 0.82, -1.94);
  noseUpper.rotation.x = 0.14;
  gearGroup.add(noseUpper);

  const nosePiston = new THREE.Mesh(oleoPistonGeo, chromeMat);
  nosePiston.position.set(0, 0.48, -1.99);
  nosePiston.rotation.x = 0.14;
  gearGroup.add(nosePiston);

  // Articulated Scissor Torque Links on aft side of nose strut
  const linkTop = new THREE.Mesh(linkGeo, darkMetalMat);
  linkTop.position.set(0, 0.58, -1.92);
  linkTop.rotation.x = -0.68;
  const linkBot = new THREE.Mesh(linkGeo, darkMetalMat);
  linkBot.position.set(0, 0.48, -1.92);
  linkBot.rotation.x = 0.68;
  gearGroup.add(linkTop, linkBot);

  for (const fx of [-0.11, 0.11]) {
    const fLeg = new THREE.Mesh(forkLegGeo, darkMetalMat);
    fLeg.position.set(fx, 0.31, -2.02);
    gearGroup.add(fLeg);

    const towLug = new THREE.Mesh(towLugGeo, chromeMat);
    towLug.rotation.z = Math.PI / 2;
    towLug.position.set(fx * 1.28, 0.26, -2.02);
    gearGroup.add(towLug);
  }

  // Left & Right Main Wheels (grounded flush on Y = 0) + Authentic Tapered Flat Spring-Steel Blade Legs
  const mainLegGeo = createTaperedSpringBladeGeometry(1.06, 0.125, 0.028, 0.068, 0.019, 10, 20);
  const stepGeo = new THREE.BoxGeometry(0.14, 0.022, 0.072);
  const stepCollarGeo = new THREE.BoxGeometry(0.044, 0.056, 0.106);
  const hoseClipGeo = new THREE.BoxGeometry(0.036, 0.018, 0.026);
  geometries.push(mainLegGeo, stepGeo, stepCollarGeo, hoseClipGeo);

  for (const side of [-1, 1] as const) {
    buildWheel(side * 1.26, 0.265, 0.46, 1.0);
    // Exact vector from fuselage belly gear box (±0.52, 0.94, 0.46) to wheel hub (±1.26, 0.265, 0.46)
    const leg = new THREE.Mesh(mainLegGeo, wingPaintMat);
    leg.position.set(side * 0.89, 0.602, 0.46);
    leg.rotation.z = side * 0.831;
    trackExteriorMesh(leg, wingPaintMat, 'landingGear');
    gearGroup.add(leg);

    // Cabin entry boarding step clamped directly onto tapered flat spring-steel main leg
    const collar = new THREE.Mesh(stepCollarGeo, darkMetalMat);
    collar.position.set(side * 0.86, 0.63, 0.46);
    collar.rotation.z = side * 0.831;
    gearGroup.add(collar);

    const step = new THREE.Mesh(stepGeo, darkMetalMat);
    step.position.set(side * 0.80, 0.60, 0.46);
    gearGroup.add(step);

    // Flexible Hydraulic Brake Hose routed along aft trailing edge of main spring-steel leg to caliper
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.56, 0.90, 0.525),
      new THREE.Vector3(side * 0.82, 0.67, 0.515),
      new THREE.Vector3(side * 1.08, 0.43, 0.508),
      new THREE.Vector3(side * 1.195, 0.315, 0.53),
    ]);
    const hoseGeo = new THREE.TubeGeometry(hoseCurve, 18, 0.008, 8, false);
    geometries.push(hoseGeo);
    const hoseMesh = new THREE.Mesh(hoseGeo, brakeHoseMat);
    gearGroup.add(hoseMesh);

    // Brake line retention clips along leg
    for (const frac of [0.32, 0.68]) {
      const clipPos = hoseCurve.getPoint(frac);
      const clip = new THREE.Mesh(hoseClipGeo, chromeMat);
      clip.position.copy(clipPos);
      clip.rotation.z = side * 0.831;
      gearGroup.add(clip);
    }
  }

  // =========================================================================
  // 8. HIGH-POLYGON INTERACTIVE COCKPIT & GARMIN G1000 NAV III INSTRUMENT PANEL
  // =========================================================================
  const cockpitRig = buildDetailedCockpit(
    sim,
    textures,
    g1000Textures,
    onPlayClick,
    registerTarget,
    hullStations
  );
  groups.cockpit.add(cockpitRig.group);

  // =========================================================================
  // SMOOTH DAMPED ANIMATION & STATE SYNCHRONIZATION
  // =========================================================================
  let curLeftDoor = 0;
  let curRightDoor = 0;
  let curCowlOpen = 0;
  let curExploded = 0;
  let curFlaps = 0;
  let lastXray = false;

  const update = (state: AircraftState, dt: number) => {
    const safeDt = Math.max(0.001, Math.min(0.05, dt));
    const insp = state.inspection;

    (Object.keys(groups) as SubsystemVisibilityKey[]).forEach((key) => {
      groups[key].visible = insp.visibility[key];
    });

    const showXray = insp.xrayEnabled;

    if (showXray !== lastXray) {
      lastXray = showXray;
      for (const entry of exteriorSkinMeshes) {
        if (showXray) {
          entry.mesh.material = xraySkinMat;
          entry.mesh.renderOrder = 2;
        } else {
          entry.mesh.material = entry.baseMat;
          entry.mesh.renderOrder = 0;
        }
      }
      engineRig.setCutawayMode(showXray);
    }

    if (showXray) {
      xraySkinMat.uniforms.uOpacity.value = insp.xrayOpacity;
    }

    curLeftDoor = THREE.MathUtils.damp(curLeftDoor, insp.leftDoorOpen ? 1 : 0, 7, safeDt);
    curRightDoor = THREE.MathUtils.damp(curRightDoor, insp.rightDoorOpen ? 1 : 0, 7, safeDt);
    curCowlOpen = THREE.MathUtils.damp(curCowlOpen, insp.cowlingOpen ? 1 : 0, 6, safeDt);
    curExploded = THREE.MathUtils.damp(curExploded, insp.explodedAmount, 6, safeDt);
    curFlaps = THREE.MathUtils.damp(curFlaps, (insp.flapsActualDeg * Math.PI) / 180, 10, safeDt);

    leftDoorHinge.rotation.y = -curLeftDoor * 1.15;
    rightDoorHinge.rotation.y = curRightDoor * 1.15;

    upperCowlGroup.position.set(0, curCowlOpen * 0.85 + curExploded * 1.05, -curExploded * 0.65);
    lowerCowlGroup.position.set(0, -curCowlOpen * 0.42 - curExploded * 0.52, -curExploded * 0.65);

    groups.wings.position.set(0, curExploded * 1.15, 0);
    groups.fuelTanks.position.set(0, curExploded * 1.65, 0);
    groups.engine.position.set(0, 0, -curExploded * 1.45);
    groups.electrical.position.set(-curExploded * 0.9, curExploded * 0.35, -curExploded * 0.45);
    groups.landingGear.position.set(0, -curExploded * 0.35, 0);

    // Authentic Cessna 172S slotted Fowler flap motion: aft (+Z) and slightly down (-Y) along track while pitching down
    const flapNorm = Math.min(1, curFlaps / ((30 * Math.PI) / 180));
    flapPivots.forEach((fp) => {
      fp.position.set(0, -0.044 * flapNorm, 0.105 * flapNorm);
      fp.rotation.x = curFlaps;
    });
    if (aileronPivots.length === 2) {
      const ailRad = insp.controlTestAileron * 0.35;
      aileronPivots[0].rotation.x = -ailRad;
      aileronPivots[1].rotation.x = ailRad;
    }
    elevatorPivot.rotation.x = insp.controlTestElevator * 0.35;
    rudderPivot.rotation.y = insp.controlTestRudder * 0.38;

    cockpitRig.updateFromState(state);
    engineRig.updateFromState(state);

    const leftNorm = Math.max(0.02, state.fuel.leftTankGal / FUEL_SPECS.usablePerTankGal);
    const rightNorm = Math.max(0.02, state.fuel.rightTankGal / FUEL_SPECS.usablePerTankGal);
    leftFuelFluid.visible = state.fuel.leftTankGal > 0.05;
    rightFuelFluid.visible = state.fuel.rightTankGal > 0.05;
    leftFuelFluid.scale.y = leftNorm;
    rightFuelFluid.scale.y = rightNorm;
    leftFuelFluid.position.y = 2.08 + leftNorm * 0.065;
    rightFuelFluid.position.y = 2.08 + rightNorm * 0.065;

    const lts = state.electrical.lightsActive;
    const beaconPulse = lts.beaconStrobe
      ? 0.6 + 2.0 * Math.max(0, Math.sin(state.simTimeSec * 6.5))
      : 0.05;
    beaconMat.emissiveIntensity = beaconPulse;
    navRedMat.emissiveIntensity = lts.beaconStrobe ? 1.6 : 0.05;
    navGreenMat.emissiveIntensity = lts.beaconStrobe ? 1.6 : 0.05;
    landingLampMat.emissiveIntensity = lts.landing ? 2.8 : lts.taxi ? 1.2 : 0.05;
  };

  return {
    root,
    engineRig,
    interactables,
    externalModelSlot,
    update,
    dispose: () => {
      cockpitRig.dispose();
      engineRig.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
