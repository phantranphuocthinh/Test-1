import * as THREE from 'three';
import { AircraftState } from '../core/AircraftState';
import { IO360_L2A_SPECS } from '../core/c172sSpecs';
import { createTwistedPropBladeGeometry } from './aircraftGeometry';
import { ProceduralTextureSet } from './proceduralTextures';

export interface CylinderRig {
  id: 1 | 2 | 3 | 4;
  bankSign: 1 | -1; // +1 right (+X), -1 left (-X)
  pistonGroup: THREE.Group;
  conRodGroup: THREE.Group;
  intakeValve: THREE.Mesh;
  exhaustValve: THREE.Mesh;
  sparkGlow: THREE.Mesh;
  sparkMat: THREE.MeshBasicMaterial;
  barrelMat: THREE.MeshStandardMaterial;
  baseZ: number;
}

export interface EngineAssemblyHandle {
  root: THREE.Group;
  crankshaftGroup: THREE.Group;
  propellerGroup: THREE.Group;
  propBlurDisc: THREE.Mesh;
  propBlurMat: THREE.MeshBasicMaterial;
  cylinders: CylinderRig[];
  updateFromState: (state: AircraftState) => void;
  setCutawayMode: (cutaway: boolean) => void;
  dispose: () => void;
}

/**
 * High-detail Textron Lycoming IO-360-L2A 4-cylinder horizontally opposed engine
 * & twisted-airfoil McCauley 75" propeller locked 1:1 to crankshaft rotation.
 */
export function buildEngineAssembly(textures: ProceduralTextureSet): EngineAssemblyHandle {
  const root = new THREE.Group();
  root.name = 'Powerplant_IO360_L2A';
  root.userData.componentId = 'engine';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Calibrated PBR metals with strong roughness/metalness differentiation
  const crankcaseMat = new THREE.MeshStandardMaterial({
    color: 0x646b73,
    roughness: 0.56,
    metalness: 0.65,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.005,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4dae0,
    roughness: 0.18,
    metalness: 0.94,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.002,
  });
  const pistonMat = new THREE.MeshStandardMaterial({
    color: 0xe5e9ee,
    roughness: 0.22,
    metalness: 0.9,
  });
  const conRodMat = new THREE.MeshStandardMaterial({
    color: 0x8b939c,
    roughness: 0.32,
    metalness: 0.85,
  });
  const valveMat = new THREE.MeshStandardMaterial({
    color: 0xd9a05b,
    roughness: 0.24,
    metalness: 0.88,
  });
  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x6a5a4e,
    roughness: 0.48,
    metalness: 0.72,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.003,
  });
  const accessoryMat = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    roughness: 0.48,
    metalness: 0.4,
  });
  const baffleMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.68,
    metalness: 0.25,
  });
  const propBladeMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.24,
    metalness: 0.58,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.002,
  });
  const propTipMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.28,
    metalness: 0.12,
  });
  const spinnerMat = new THREE.MeshStandardMaterial({
    color: 0xf0f2f5,
    roughness: 0.09,
    metalness: 0.98,
    envMapIntensity: 1.5,
  });
  const beltRubberMat = new THREE.MeshStandardMaterial({
    color: 0x101215,
    roughness: 0.88,
    metalness: 0.05,
  });
  const baffleAlumMat = new THREE.MeshStandardMaterial({
    color: 0xb8c0c9,
    roughness: 0.34,
    metalness: 0.84,
    bumpMap: textures.brushedMetalBump,
    bumpScale: 0.003,
    side: THREE.DoubleSide,
  });
  const orangeSiliconeMat = new THREE.MeshStandardMaterial({
    color: 0xe65319,
    roughness: 0.52,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const anBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d5bd6,
    roughness: 0.22,
    metalness: 0.88,
  });
  const anRedMat = new THREE.MeshStandardMaterial({
    color: 0xd12626,
    roughness: 0.22,
    metalness: 0.88,
  });

  materials.push(
    crankcaseMat,
    steelMat,
    pistonMat,
    conRodMat,
    valveMat,
    exhaustMat,
    accessoryMat,
    baffleMat,
    propBladeMat,
    propTipMat,
    spinnerMat,
    beltRubberMat,
    baffleAlumMat,
    orangeSiliconeMat,
    anBlueMat,
    anRedMat
  );

  // 1. Cast Aluminum Crankcase, Stiffening Ribs, Oil Sump & Nose Extension
  const caseGeo = new THREE.BoxGeometry(0.25, 0.24, 0.64);
  const caseRibGeo = new THREE.BoxGeometry(0.28, 0.26, 0.025);
  const sumpGeo = new THREE.BoxGeometry(0.21, 0.14, 0.54);
  const noseConeGeo = new THREE.CylinderGeometry(0.068, 0.115, 0.24, 32);
  const flangeGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.028, 32);
  geometries.push(caseGeo, caseRibGeo, sumpGeo, noseConeGeo, flangeGeo);

  const crankcase = new THREE.Mesh(caseGeo, crankcaseMat);
  crankcase.userData.componentId = 'engine';
  root.add(crankcase);

  for (const rz of [-0.26, -0.09, 0.09, 0.26]) {
    const rib = new THREE.Mesh(caseRibGeo, crankcaseMat);
    rib.position.set(0, 0, rz);
    root.add(rib);
  }

  const oilSump = new THREE.Mesh(sumpGeo, accessoryMat);
  oilSump.position.set(0, -0.18, 0.02);
  oilSump.userData.componentId = 'engine';
  root.add(oilSump);

  const noseHousing = new THREE.Mesh(noseConeGeo, crankcaseMat);
  noseHousing.rotation.x = Math.PI / 2;
  noseHousing.position.set(0, 0, -0.42);
  root.add(noseHousing);

  // Rear Accessory Case (Dual Slick Magnetos + Spin-on Oil Filter + Fuel Servo)
  const magGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.13, 24);
  const filterGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.12, 24);
  const starterGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.22, 24);
  geometries.push(magGeo, filterGeo, starterGeo);

  for (const mx of [-0.078, 0.078]) {
    const mag = new THREE.Mesh(magGeo, accessoryMat);
    mag.rotation.x = Math.PI / 2;
    mag.position.set(mx, 0.065, 0.37);
    mag.userData.componentId = 'engine';
    root.add(mag);
  }
  const oilFilter = new THREE.Mesh(filterGeo, baffleMat);
  oilFilter.rotation.x = Math.PI / 2;
  oilFilter.position.set(0, -0.06, 0.39);
  root.add(oilFilter);

  const starterMotor = new THREE.Mesh(starterGeo, accessoryMat);
  starterMotor.rotation.x = Math.PI / 2;
  starterMotor.position.set(-0.15, -0.12, -0.18);
  root.add(starterMotor);

  // Belt-driven 60A Alternator + Pulley & Belt (front-right lower)
  const altGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.15, 24);
  const pulleyGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.025, 24);
  const ringGearGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.022, 36);
  geometries.push(altGeo, pulleyGeo, ringGearGeo);

  const altMesh = new THREE.Mesh(altGeo, steelMat);
  altMesh.rotation.x = Math.PI / 2;
  altMesh.position.set(0.18, -0.14, -0.26);
  altMesh.userData.componentId = 'electrical';
  root.add(altMesh);

  const altPulley = new THREE.Mesh(pulleyGeo, accessoryMat);
  altPulley.rotation.x = Math.PI / 2;
  altPulley.position.set(0.18, -0.14, -0.35);
  root.add(altPulley);

  // Continuous rubber alternator V-belt wrapping tangent around crankshaft ring gear & alternator pulley
  const beltPts: THREE.Vector3[] = [];
  const r1 = 0.149;
  const r2 = 0.039;
  const cx2 = 0.18;
  const cy2 = -0.14;
  const dist12 = Math.hypot(cx2, cy2);
  const alpha12 = Math.atan2(cy2, cx2);
  const beta12 = Math.acos((r1 - r2) / dist12);
  const a1Start = alpha12 + beta12;
  const a1End = alpha12 - beta12 + Math.PI * 2;
  for (let k = 0; k <= 20; k++) {
    const a = THREE.MathUtils.lerp(a1Start, a1End, k / 20);
    beltPts.push(new THREE.Vector3(Math.cos(a) * r1, Math.sin(a) * r1, -0.35));
  }
  const a2Start = alpha12 - beta12;
  const a2End = alpha12 + beta12;
  for (let k = 0; k <= 10; k++) {
    const a = THREE.MathUtils.lerp(a2Start, a2End, k / 10);
    beltPts.push(new THREE.Vector3(cx2 + Math.cos(a) * r2, cy2 + Math.sin(a) * r2, -0.35));
  }
  const vBeltGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(beltPts, true),
    52,
    0.0085,
    8,
    true
  );
  geometries.push(vBeltGeo);
  root.add(new THREE.Mesh(vBeltGeo, beltRubberMat));

  // Under-sump stainless crossover exhaust muffler & tailpipe
  const mufflerGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.34, 24);
  const tailpipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, -0.31, 0.02),
    new THREE.Vector3(0.06, -0.44, 0.12),
    new THREE.Vector3(0.05, -0.58, 0.24),
  ]);
  const tailpipeGeo = new THREE.TubeGeometry(tailpipeCurve, 20, 0.024, 14, false);
  geometries.push(mufflerGeo, tailpipeGeo);

  const muffler = new THREE.Mesh(mufflerGeo, exhaustMat);
  muffler.rotation.z = Math.PI / 2;
  muffler.position.set(0, -0.31, 0.02);
  root.add(muffler);
  root.add(new THREE.Mesh(tailpipeGeo, exhaustMat));

  // Under-sump Bendix RSA Fuel Servo / Induction Airbox & Corrugated Orange SCAT Ducting
  const airboxGeo = new THREE.BoxGeometry(0.16, 0.095, 0.18);
  const airFilterGeo = new THREE.BoxGeometry(0.13, 0.065, 0.022);
  const scatRingGeo = new THREE.TorusGeometry(0.031, 0.004, 6, 16);
  geometries.push(airboxGeo, airFilterGeo, scatRingGeo);

  const airbox = new THREE.Mesh(airboxGeo, baffleAlumMat);
  airbox.position.set(0, -0.255, -0.19);
  airbox.userData.componentId = 'engine';
  root.add(airbox);

  const airFilter = new THREE.Mesh(airFilterGeo, accessoryMat);
  airFilter.position.set(0, -0.255, -0.285);
  root.add(airFilter);

  const intakeScatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.275, -0.45),
    new THREE.Vector3(-0.02, -0.285, -0.36),
    new THREE.Vector3(0, -0.255, -0.26),
  ]);
  const intakeScatGeo = new THREE.TubeGeometry(intakeScatCurve, 18, 0.028, 12, false);
  const heatScatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, -0.28, 0.02),
    new THREE.Vector3(0.21, -0.23, 0.24),
    new THREE.Vector3(0.24, -0.12, 0.56),
    new THREE.Vector3(0.22, -0.06, 0.80),
  ]);
  const heatScatGeo = new THREE.TubeGeometry(heatScatCurve, 24, 0.024, 12, false);
  geometries.push(intakeScatGeo, heatScatGeo);
  root.add(new THREE.Mesh(intakeScatGeo, orangeSiliconeMat));
  root.add(new THREE.Mesh(heatScatGeo, orangeSiliconeMat));

  // Corrugation rib rings along the SCAT hoses for authentic wire-reinforced silicone look
  const ribTangent = new THREE.Vector3();
  const ribUp = new THREE.Vector3(0, 0, 1);
  for (let k = 1; k <= 8; k++) {
    const pt = heatScatCurve.getPoint(k / 9);
    heatScatCurve.getTangent(k / 9, ribTangent);
    const ring = new THREE.Mesh(scatRingGeo, accessoryMat);
    ring.scale.setScalar(0.84);
    ring.position.copy(pt);
    ring.quaternion.setFromUnitVectors(ribUp, ribTangent);
    root.add(ring);
  }

  // Wrap-Around Aluminum Cylinder Cooling Baffles & Orange Silicone Upper Cowl Seals (hidden in cutaway mode)
  const coolingBafflesGroup = new THREE.Group();
  coolingBafflesGroup.name = 'Cylinder_Cooling_Baffles';
  root.add(coolingBafflesGroup);

  const sideBaffleGeo = new THREE.BoxGeometry(0.012, 0.14, 0.54);
  const rearBaffleGeo = new THREE.BoxGeometry(0.32, 0.16, 0.012);
  const frontDamGeo = new THREE.BoxGeometry(0.28, 0.075, 0.012);
  const sealStripSideGeo = new THREE.BoxGeometry(0.014, 0.055, 0.56);
  const sealStripRearGeo = new THREE.BoxGeometry(0.34, 0.06, 0.014);
  geometries.push(sideBaffleGeo, rearBaffleGeo, frontDamGeo, sealStripSideGeo, sealStripRearGeo);

  for (const side of [-1, 1] as const) {
    const zShift = side === 1 ? -0.05 : 0.07;
    // Outer cylinder-bank aluminum wrap-around cheek baffle
    const sBaf = new THREE.Mesh(sideBaffleGeo, baffleAlumMat);
    sBaf.position.set(side * 0.455, 0.055, zShift);
    coolingBafflesGroup.add(sBaf);

    // Orange silicone upper cowl seal along outer baffle edge
    const sSeal = new THREE.Mesh(sealStripSideGeo, orangeSiliconeMat);
    sSeal.position.set(side * 0.458, 0.145, zShift);
    sSeal.rotation.z = -side * 0.24;
    coolingBafflesGroup.add(sSeal);

    // Rear cylinder-bank cooling plenum bulkhead + orange silicone seal
    const rBaf = new THREE.Mesh(rearBaffleGeo, baffleAlumMat);
    rBaf.position.set(side * 0.295, 0.055, zShift + 0.268);
    coolingBafflesGroup.add(rBaf);

    const rSeal = new THREE.Mesh(sealStripRearGeo, orangeSiliconeMat);
    rSeal.position.set(side * 0.295, 0.155, zShift + 0.272);
    rSeal.rotation.x = -0.22;
    coolingBafflesGroup.add(rSeal);

    // Front lower cylinder air dam + silicone lip
    const fDam = new THREE.Mesh(frontDamGeo, baffleAlumMat);
    fDam.position.set(side * 0.28, -0.045, zShift - 0.265);
    coolingBafflesGroup.add(fDam);
  }

  // Tubular steel engine mount truss connecting back to firewall
  const mountNodes: [THREE.Vector3, THREE.Vector3][] = [
    [new THREE.Vector3(-0.14, 0.12, 0.30), new THREE.Vector3(-0.34, 0.28, 0.84)],
    [new THREE.Vector3(0.14, 0.12, 0.30), new THREE.Vector3(0.34, 0.28, 0.84)],
    [new THREE.Vector3(-0.14, -0.14, 0.30), new THREE.Vector3(-0.34, -0.26, 0.84)],
    [new THREE.Vector3(0.14, -0.14, 0.30), new THREE.Vector3(0.34, -0.26, 0.84)],
    [new THREE.Vector3(-0.14, 0.12, 0.30), new THREE.Vector3(-0.34, -0.26, 0.84)],
    [new THREE.Vector3(0.14, 0.12, 0.30), new THREE.Vector3(0.34, -0.26, 0.84)],
  ];
  for (const [p0, p1] of mountNodes) {
    const curve = new THREE.LineCurve3(p0, p1);
    const tubeGeo = new THREE.TubeGeometry(curve, 6, 0.013, 10, false);
    geometries.push(tubeGeo);
    root.add(new THREE.Mesh(tubeGeo, baffleMat));
  }

  // Precision Bendix RSA Fuel Injection Flow Divider ("Spider"), Stainless Lines & Anodized AN Fittings
  const spiderGeo = new THREE.CylinderGeometry(0.036, 0.04, 0.042, 20);
  const spiderCapGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.022, 16);
  const anHexGeo = new THREE.CylinderGeometry(0.0095, 0.0095, 0.018, 6);
  geometries.push(spiderGeo, spiderCapGeo, anHexGeo);
  const spider = new THREE.Mesh(spiderGeo, steelMat);
  spider.position.set(0, 0.145, 0.01);
  root.add(spider);
  const spiderCap = new THREE.Mesh(spiderCapGeo, accessoryMat);
  spiderCap.position.set(0, 0.175, 0.01);
  root.add(spiderCap);

  // Main metered fuel supply line from under-sump fuel servo up to spider with red & blue AN swivel nuts
  const mainFuelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.07, -0.22, -0.15),
    new THREE.Vector3(0.12, -0.02, -0.08),
    new THREE.Vector3(0.02, 0.14, -0.02),
  ]);
  const mainFuelGeo = new THREE.TubeGeometry(mainFuelCurve, 16, 0.0065, 8, false);
  geometries.push(mainFuelGeo);
  root.add(new THREE.Mesh(mainFuelGeo, steelMat));
  const mainAnRed = new THREE.Mesh(anHexGeo, anRedMat);
  mainAnRed.scale.setScalar(1.35);
  mainAnRed.position.set(0.02, 0.145, -0.025);
  mainAnRed.rotation.x = Math.PI / 2;
  const mainAnBlue = new THREE.Mesh(anHexGeo, anBlueMat);
  mainAnBlue.scale.setScalar(1.35);
  mainAnBlue.position.set(0.07, -0.21, -0.15);
  root.add(mainAnRed, mainAnBlue);

  const injectorTargets: [number, number][] = [
    [0.24, -0.19],
    [-0.24, -0.07],
    [0.24, 0.09],
    [-0.24, 0.21],
  ];
  for (const [ix, iz] of injectorTargets) {
    const side = Math.sign(ix);
    const fuelLineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.03, 0.155, 0.01),
      new THREE.Vector3(side * 0.14, 0.185, iz * 0.55),
      new THREE.Vector3(ix, 0.11, iz),
    ]);
    const fuelLineGeo = new THREE.TubeGeometry(fuelLineCurve, 16, 0.0045, 8, false);
    geometries.push(fuelLineGeo);
    root.add(new THREE.Mesh(fuelLineGeo, steelMat));

    // Anodized Blue AN fitting at flow divider spider port & Anodized Red AN fitting at cylinder injector nozzle
    const spiderAn = new THREE.Mesh(anHexGeo, anBlueMat);
    spiderAn.position.set(side * 0.036, 0.155, 0.01 + Math.sign(iz) * 0.014);
    spiderAn.rotation.z = Math.PI / 2;
    root.add(spiderAn);

    const cylAn = new THREE.Mesh(anHexGeo, anRedMat);
    cylAn.position.set(ix, 0.112, iz);
    root.add(cylAn);

    const sparkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.08, 0.09, 0.34),
      new THREE.Vector3(side * 0.18, 0.15, (0.34 + iz) * 0.5),
      new THREE.Vector3(ix * 1.15, 0.075, iz),
    ]);
    const sparkGeo = new THREE.TubeGeometry(sparkCurve, 16, 0.0055, 8, false);
    geometries.push(sparkGeo);
    root.add(new THREE.Mesh(sparkGeo, accessoryMat));
  }

  // 2. Rotating Crankshaft + Ring Gear + 4 Throws + Parented McCauley Propeller (1:1 sync)
  const crankshaftGroup = new THREE.Group();
  crankshaftGroup.name = 'Crankshaft_And_Prop_Flange';
  root.add(crankshaftGroup);

  const shaftGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.94, 24);
  geometries.push(shaftGeo);
  const mainShaft = new THREE.Mesh(shaftGeo, steelMat);
  mainShaft.rotation.x = Math.PI / 2;
  mainShaft.position.set(0, 0, -0.17);
  crankshaftGroup.add(mainShaft);

  const ringGear = new THREE.Mesh(ringGearGeo, steelMat);
  ringGear.rotation.x = Math.PI / 2;
  ringGear.position.set(0, 0, -0.35);
  crankshaftGroup.add(ringGear);

  const propFlange = new THREE.Mesh(flangeGeo, steelMat);
  propFlange.rotation.x = Math.PI / 2;
  propFlange.position.set(0, 0, -0.57);
  crankshaftGroup.add(propFlange);

  // Crankshaft counterweights & crankpins
  const webGeo = new THREE.BoxGeometry(0.115, 0.062, 0.026);
  const pinGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.062, 18);
  geometries.push(webGeo, pinGeo);

  const cylZOffsets = [-0.19, -0.07, 0.09, 0.21];
  IO360_L2A_SPECS.cylinderLayout.forEach((layout, i) => {
    const throwRad = (layout.crankThrowDeg * Math.PI) / 180;
    const z = cylZOffsets[i];
    const web = new THREE.Mesh(webGeo, steelMat);
    web.position.set(Math.cos(throwRad) * 0.026, Math.sin(throwRad) * 0.026, z);
    web.rotation.z = throwRad;
    crankshaftGroup.add(web);

    const pin = new THREE.Mesh(pinGeo, steelMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(Math.cos(throwRad) * 0.052, Math.sin(throwRad) * 0.052, z);
    crankshaftGroup.add(pin);
  });

  // 3. McCauley 75-inch 2-Blade Twisted-Airfoil Propeller parented to Crankshaft
  const propellerGroup = new THREE.Group();
  propellerGroup.name = 'Propeller_McCauley_75in';
  propellerGroup.position.set(0, 0, -0.59);
  propellerGroup.userData.componentId = 'propeller';
  crankshaftGroup.add(propellerGroup);

  // High-segment parabolic polished aluminum spinner (48 radial segments)
  const spinnerPoints: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18; // 0 = tip, 1 = backplate
    const r = Math.max(0.001, 0.168 * Math.pow(t, 0.58));
    const y = 0.30 - t * 0.34;
    spinnerPoints.push(new THREE.Vector2(r, y));
  }
  spinnerPoints.push(new THREE.Vector2(0.168, -0.055));
  spinnerPoints.push(new THREE.Vector2(0.08, -0.055));

  const spinnerGeo = new THREE.LatheGeometry(spinnerPoints, 48);
  geometries.push(spinnerGeo);
  const spinner = new THREE.Mesh(spinnerGeo, spinnerMat);
  spinner.rotation.x = -Math.PI / 2;
  spinner.castShadow = true;
  spinner.userData.componentId = 'propeller';
  propellerGroup.add(spinner);

  // Spinner backplate bolt ring (12 instanced fasteners)
  const boltGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.012, 8);
  geometries.push(boltGeo);
  const boltInst = new THREE.InstancedMesh(boltGeo, accessoryMat, 12);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bDummy.position.set(Math.cos(a) * 0.162, Math.sin(a) * 0.162, 0.025);
    bDummy.rotation.set(0, 0, a + Math.PI / 2);
    bDummy.updateMatrix();
    boltInst.setMatrixAt(i, bDummy.matrix);
  }
  boltInst.computeBoundingSphere();
  propellerGroup.add(boltInst);

  // Sculpted twisted Clark-Y airfoil blades (total diameter 1.905 m -> half 0.952 m)
  const bladeGeo = createTwistedPropBladeGeometry(0.952, 24, 16);
  const hubClampGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.12, 20);
  const tipStripeGeo = new THREE.BoxGeometry(0.086, 0.075, 0.014);
  geometries.push(bladeGeo, hubClampGeo, tipStripeGeo);

  for (const sign of [1, -1]) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = sign === 1 ? 0 : Math.PI;

    const clamp = new THREE.Mesh(hubClampGeo, steelMat);
    clamp.position.set(0, 0.11, 0);
    bladeHolder.add(clamp);

    const blade = new THREE.Mesh(bladeGeo, propBladeMat);
    blade.castShadow = true;
    blade.userData.componentId = 'propeller';
    bladeHolder.add(blade);

    const tipStripe = new THREE.Mesh(tipStripeGeo, propTipMat);
    tipStripe.position.set(0, 0.875, 0);
    tipStripe.rotation.y = 0.23;
    tipStripe.userData.componentId = 'propeller';
    bladeHolder.add(tipStripe);

    propellerGroup.add(bladeHolder);
  }

  // Translucent motion-blur propeller disc (only visible at high RPM > 700)
  const blurGeo = new THREE.CircleGeometry(0.95, 48);
  geometries.push(blurGeo);
  const propBlurMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  materials.push(propBlurMat);
  const propBlurDisc = new THREE.Mesh(blurGeo, propBlurMat);
  propBlurDisc.position.set(0, 0, -0.01);
  propBlurDisc.renderOrder = 3;
  propellerGroup.add(propBlurDisc);

  // 4. Four Horizontally Opposed Finned Cylinders, Pistons, Pushrods, Valves, Headers & Sparks
  const barrelGeo = new THREE.CylinderGeometry(0.082, 0.078, 0.22, 32, 1, true);
  const finGeo = new THREE.CylinderGeometry(0.104, 0.104, 0.0045, 32);
  const headGeo = new THREE.BoxGeometry(0.088, 0.165, 0.165);
  const rockerCoverGeo = new THREE.BoxGeometry(0.038, 0.145, 0.145);
  const pushrodTubeGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.24, 12);
  const pistonGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.078, 28);
  const conRodGeo = new THREE.BoxGeometry(0.16, 0.022, 0.024);
  const valveGeo = new THREE.CylinderGeometry(0.007, 0.02, 0.065, 16);
  const sparkGeo = new THREE.SphereGeometry(0.025, 16, 16);
  geometries.push(
    barrelGeo,
    finGeo,
    headGeo,
    rockerCoverGeo,
    pushrodTubeGeo,
    pistonGeo,
    conRodGeo,
    valveGeo,
    sparkGeo
  );

  const cylinders: CylinderRig[] = [];

  IO360_L2A_SPECS.cylinderLayout.forEach((layout, i) => {
    const bankSign: 1 | -1 = layout.bank === 'right' ? 1 : -1;
    const z = cylZOffsets[i];

    const barrelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4048,
      roughness: 0.46,
      metalness: 0.78,
      transparent: false,
      opacity: 1,
      side: THREE.DoubleSide,
    });
    materials.push(barrelMat);

    const cylGroup = new THREE.Group();
    cylGroup.position.set(0, 0, z);
    root.add(cylGroup);

    // Finned cylinder barrel (10 dense machined fins via InstancedMesh per cylinder)
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(bankSign * 0.24, 0, 0);
    barrel.userData.componentId = 'engine';
    cylGroup.add(barrel);

    const finInst = new THREE.InstancedMesh(finGeo, barrelMat, 10);
    const fDummy = new THREE.Object3D();
    for (let f = 0; f < 10; f++) {
      fDummy.position.set(bankSign * (0.145 + f * 0.02), 0, 0);
      fDummy.rotation.set(0, 0, Math.PI / 2);
      fDummy.updateMatrix();
      finInst.setMatrixAt(f, fDummy.matrix);
    }
    finInst.computeBoundingSphere();
    cylGroup.add(finInst);

    // Sculpted cylinder head & bolted valve rocker cover
    const head = new THREE.Mesh(headGeo, crankcaseMat);
    head.position.set(bankSign * 0.37, 0, 0);
    head.userData.componentId = 'engine';
    cylGroup.add(head);

    const rockerCover = new THREE.Mesh(rockerCoverGeo, steelMat);
    rockerCover.position.set(bankSign * 0.43, 0, 0);
    rockerCover.userData.componentId = 'engine';
    cylGroup.add(rockerCover);

    // Twin pushrod shrouds beneath cylinder
    for (const pz of [-0.036, 0.036]) {
      const pr = new THREE.Mesh(pushrodTubeGeo, steelMat);
      pr.rotation.z = Math.PI / 2;
      pr.position.set(bankSign * 0.24, -0.095, pz);
      cylGroup.add(pr);
    }

    // Swept curved exhaust header running from cylinder head to under-sump muffler
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bankSign * 0.34, -0.08, 0),
      new THREE.Vector3(bankSign * 0.31, -0.22, -z * 0.25),
      new THREE.Vector3(bankSign * 0.14, -0.31, 0.02 - z),
    ]);
    const headerGeo = new THREE.TubeGeometry(headerCurve, 18, 0.02, 12, false);
    geometries.push(headerGeo);
    cylGroup.add(new THREE.Mesh(headerGeo, exhaustMat));

    // Curved intake manifold runner from sump plenum to cylinder head
    const intakeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bankSign * 0.1, -0.18, 0.02 - z),
      new THREE.Vector3(bankSign * 0.26, -0.16, 0.04),
      new THREE.Vector3(bankSign * 0.35, -0.07, 0.045),
    ]);
    const intakeGeo = new THREE.TubeGeometry(intakeCurve, 14, 0.017, 10, false);
    geometries.push(intakeGeo);
    cylGroup.add(new THREE.Mesh(intakeGeo, steelMat));

    // Reciprocating Piston
    const pistonGroup = new THREE.Group();
    const pistonMesh = new THREE.Mesh(pistonGeo, pistonMat);
    pistonMesh.rotation.z = Math.PI / 2;
    pistonGroup.add(pistonMesh);
    pistonGroup.position.set(bankSign * 0.23, 0, 0);
    cylGroup.add(pistonGroup);

    // Articulated Connecting Rod
    const conRodGroup = new THREE.Group();
    const rodMesh = new THREE.Mesh(conRodGeo, conRodMat);
    rodMesh.position.set(-bankSign * 0.08, 0, 0);
    conRodGroup.add(rodMesh);
    cylGroup.add(conRodGroup);

    // Intake & Exhaust Valves
    const intakeValve = new THREE.Mesh(valveGeo, valveMat);
    intakeValve.rotation.z = bankSign * (Math.PI / 2);
    intakeValve.position.set(bankSign * 0.33, 0.032, -0.025);
    cylGroup.add(intakeValve);

    const exhaustValve = new THREE.Mesh(valveGeo, valveMat);
    exhaustValve.rotation.z = bankSign * (Math.PI / 2);
    exhaustValve.position.set(bankSign * 0.33, -0.032, 0.025);
    cylGroup.add(exhaustValve);

    // Combustion Spark Flash Indicator inside cylinder chamber
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffa94d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    materials.push(sparkMat);
    const sparkGlow = new THREE.Mesh(sparkGeo, sparkMat);
    sparkGlow.position.set(bankSign * 0.31, 0, 0);
    cylGroup.add(sparkGlow);

    cylinders.push({
      id: layout.id,
      bankSign,
      pistonGroup,
      conRodGroup,
      intakeValve,
      exhaustValve,
      sparkGlow,
      sparkMat,
      barrelMat,
      baseZ: z,
    });
  });

  const setCutawayMode = (cutaway: boolean) => {
    crankcaseMat.transparent = cutaway;
    crankcaseMat.opacity = cutaway ? 0.3 : 1.0;
    crankcaseMat.depthWrite = !cutaway;
    coolingBafflesGroup.visible = !cutaway;
    for (const c of cylinders) {
      c.barrelMat.transparent = cutaway;
      c.barrelMat.opacity = cutaway ? 0.24 : 1.0;
      c.barrelMat.depthWrite = !cutaway;
    }
  };

  const updateFromState = (state: AircraftState) => {
    const eng = state.engine;
    crankshaftGroup.rotation.z = -eng.crankAngleRad;
    altPulley.rotation.y = -eng.crankAngleRad * 3.8;

    const blurAlpha = Math.max(0, Math.min(0.28, ((eng.rpm - 700) / 1800) * 0.28));
    propBlurMat.opacity = blurAlpha;
    propBlurDisc.visible = blurAlpha > 0.01;

    for (let i = 0; i < 4; i++) {
      const rig = cylinders[i];
      const cylState = eng.cylinders[i];
      const pistonX = rig.bankSign * (0.22 + cylState.pistonOffsetM);
      rig.pistonGroup.position.x = pistonX;

      rig.conRodGroup.position.set(pistonX, 0, 0);
      rig.conRodGroup.rotation.z = -rig.bankSign * cylState.conRodAngleRad;

      rig.intakeValve.position.x = rig.bankSign * (0.33 - cylState.intakeValveLift * 0.022);
      rig.exhaustValve.position.x = rig.bankSign * (0.33 - cylState.exhaustValveLift * 0.022);

      rig.sparkMat.opacity = cylState.sparkFiring ? 0.94 : 0;
      rig.sparkGlow.visible = cylState.sparkFiring;
    }
  };

  return {
    root,
    crankshaftGroup,
    propellerGroup,
    propBlurDisc,
    propBlurMat,
    cylinders,
    updateFromState,
    setCutawayMode,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
