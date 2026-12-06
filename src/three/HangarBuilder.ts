import * as THREE from 'three';
import { ProceduralTextureSet } from './proceduralTextures';

export interface HangarSceneHandle {
  group: THREE.Group;
  update: (timeSec: number, windDirectionDeg: number, windSpeedKts: number) => void;
  dispose: () => void;
}

/**
 * Builds the architectural aviation hangar (with giant open sliding doorway framing the sunset)
 * PLUS a lively exterior airfield: tarmac apron, taxiway with centerline & blue edge lights,
 * active runway with threshold markings & lights, ATC control tower with rotating radar & beacon,
 * neighboring T-hangars, 100LL Avgas fuel island, animated windsock, tarmac light masts,
 * instanced tree groves, and distant horizon mountain ridge silhouettes.
 */
export function buildHangarScene(textures: ProceduralTextureSet): HangarSceneHandle {
  const group = new THREE.Group();
  group.name = 'Hangar_And_Airfield_Environment';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // =========================================================================
  // 1. RAW POURED CONCRETE HANGAR FLOOR & BAY MARKINGS (z = -15 to +16.5)
  // =========================================================================
  const hangarFloorGeo = new THREE.PlaneGeometry(28.4, 32.0);
  geometries.push(hangarFloorGeo);
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.hangarFloorMap,
    bumpMap: textures.hangarFloorBump,
    bumpScale: 0.022,
    roughnessMap: textures.hangarFloorRoughness,
    roughness: 0.96,
    metalness: 0.04,
    envMapIntensity: 0.68,
    color: 0xffffff,
  });
  materials.push(floorMat);
  const hangarFloor = new THREE.Mesh(hangarFloorGeo, floorMat);
  hangarFloor.rotation.x = -Math.PI / 2;
  hangarFloor.position.set(0, 0, 1.0);
  hangarFloor.receiveShadow = true;
  group.add(hangarFloor);

  // Exterior concrete apron & tarmac extending smoothly outside the hangar doors
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x36312d,
    bumpMap: textures.hangarFloorBump,
    bumpScale: 0.016,
    roughness: 0.86,
    metalness: 0.06,
  });
  const grassFieldMat = new THREE.MeshStandardMaterial({
    map: textures.airfieldTurfMap,
    bumpMap: textures.airfieldTurfBump,
    bumpScale: 0.09,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.02,
  });
  const runwayAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x201d1b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const taxiYellowMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.55,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce2,
    roughness: 0.55,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mutedLineMat = new THREE.MeshStandardMaterial({
    color: 0x4b4f56,
    roughness: 0.65,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials.push(apronMat, grassFieldMat, runwayAsphaltMat, taxiYellowMat, lineMat, mutedLineMat);

  // Vast surrounding airfield grass terrain out to horizon hills (no floating void!)
  const terrainGeo = new THREE.PlaneGeometry(620, 620);
  geometries.push(terrainGeo);
  const terrain = new THREE.Mesh(terrainGeo, grassFieldMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.set(0, -0.06, -40);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Concrete Apron & Ramp outside hangar doors (z = -15 to -52)
  const apronGeo = new THREE.PlaneGeometry(165, 42);
  geometries.push(apronGeo);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -0.02, -35.8);
  apron.receiveShadow = true;
  group.add(apron);

  // Parallel Taxiway Alpha (z = -56..-68) + Active Runway 27/09 (z = -84..-112)
  const taxiGeo = new THREE.PlaneGeometry(360, 14);
  const runwayGeo = new THREE.PlaneGeometry(420, 26);
  const connectorGeo = new THREE.PlaneGeometry(13, 30);
  geometries.push(taxiGeo, runwayGeo, connectorGeo);

  const taxiway = new THREE.Mesh(taxiGeo, runwayAsphaltMat);
  taxiway.rotation.x = -Math.PI / 2;
  taxiway.position.set(0, -0.015, -62);
  taxiway.receiveShadow = true;
  group.add(taxiway);

  const runway = new THREE.Mesh(runwayGeo, runwayAsphaltMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, -0.01, -98);
  runway.receiveShadow = true;
  group.add(runway);

  for (const cx of [-42, 22]) {
    const conn = new THREE.Mesh(connectorGeo, runwayAsphaltMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(cx, -0.013, -78);
    group.add(conn);
  }

  // Painted Yellow Taxiway Lead-Out Line from our hangar bay straight out onto Taxiway Alpha
  const leadOutGeo = new THREE.PlaneGeometry(0.18, 48);
  const taxiCenterGeo = new THREE.PlaneGeometry(340, 0.2);
  const rwyDashGeo = new THREE.PlaneGeometry(12, 0.65);
  const rwyEdgeGeo = new THREE.PlaneGeometry(400, 0.35);
  geometries.push(leadOutGeo, taxiCenterGeo, rwyDashGeo, rwyEdgeGeo);

  const leadOutLine = new THREE.Mesh(leadOutGeo, taxiYellowMat);
  leadOutLine.rotation.x = -Math.PI / 2;
  leadOutLine.position.set(0, 0.012, -38);
  group.add(leadOutLine);

  const taxiCenterLine = new THREE.Mesh(taxiCenterGeo, taxiYellowMat);
  taxiCenterLine.rotation.x = -Math.PI / 2;
  taxiCenterLine.position.set(0, 0.012, -62);
  group.add(taxiCenterLine);

  // Runway centerline dashes & edge stripes
  for (let rx = -150; rx <= 150; rx += 26) {
    const dash = new THREE.Mesh(rwyDashGeo, lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(rx, 0.015, -98);
    group.add(dash);
  }
  for (const rz of [-86, -110]) {
    const rEdge = new THREE.Mesh(rwyEdgeGeo, lineMat);
    rEdge.rotation.x = -Math.PI / 2;
    rEdge.position.set(0, 0.015, rz);
    group.add(rEdge);
  }

  // Hangar Interior Bay Markings (Y = 0.02)
  const centerLineGeo = new THREE.PlaneGeometry(0.08, 15.5);
  const sideLineGeo = new THREE.PlaneGeometry(0.07, 13.6);
  const crossLineGeo = new THREE.PlaneGeometry(13.4, 0.07);
  const wheelMarkGeo = new THREE.PlaneGeometry(0.6, 0.06);
  geometries.push(centerLineGeo, sideLineGeo, crossLineGeo, wheelMarkGeo);

  const centerLine = new THREE.Mesh(centerLineGeo, lineMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.set(0, 0.02, 0.4);
  group.add(centerLine);

  for (const sx of [-6.65, 6.65]) {
    const sLine = new THREE.Mesh(sideLineGeo, mutedLineMat);
    sLine.rotation.x = -Math.PI / 2;
    sLine.position.set(sx, 0.02, 0.6);
    group.add(sLine);
  }
  for (const sz of [-6.2, 7.4]) {
    const cLine = new THREE.Mesh(crossLineGeo, mutedLineMat);
    cLine.rotation.x = -Math.PI / 2;
    cLine.position.set(0, 0.02, sz);
    group.add(cLine);
  }
  for (const [wx, wz] of [
    [0, -2.02],
    [-1.26, 0.46],
    [1.26, 0.46],
  ]) {
    const tick = new THREE.Mesh(wheelMarkGeo, lineMat);
    tick.rotation.x = -Math.PI / 2;
    tick.position.set(wx, 0.021, wz);
    group.add(tick);
  }

  // Soft Radial Contact Shadow Plane grounded at Y = 0.014
  const shadowGeo = new THREE.PlaneGeometry(13.8, 10.6);
  geometries.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  materials.push(shadowMat);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.014, 0.25);
  contactShadow.renderOrder = 0;
  group.add(contactShadow);

  // =========================================================================
  // 2. ARCHITECTURAL HANGAR STRUCTURE & GIANT OPEN SLIDING DOORS
  // =========================================================================
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    bumpMap: textures.hangarWallBump,
    bumpScale: 0.04,
    roughness: 0.74,
    metalness: 0.35,
  });
  const dadoMat = new THREE.MeshStandardMaterial({
    color: 0x22252c,
    roughness: 0.62,
    metalness: 0.22,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x252830,
    roughness: 0.42,
    metalness: 0.78,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e8,
    emissive: 0xffe8d2,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });
  const sunsetWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a8,
    emissive: 0xffbc58,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  materials.push(wallMat, dadoMat, steelMat, ledMat, sunsetWindowMat);

  const sideWallGeo = new THREE.BoxGeometry(0.4, 10.2, 32);
  const sideDadoGeo = new THREE.BoxGeometry(0.48, 2.2, 32);
  const backWallGeo = new THREE.BoxGeometry(28, 10.2, 0.4);
  const roofGeo = new THREE.BoxGeometry(28.8, 0.38, 32.4);
  const headerFasciaGeo = new THREE.BoxGeometry(28.8, 1.8, 0.55);
  const doorPanelGeo = new THREE.BoxGeometry(5.6, 8.6, 0.28);
  geometries.push(sideWallGeo, sideDadoGeo, backWallGeo, roofGeo, headerFasciaGeo, doorPanelGeo);

  for (const sx of [-14, 14]) {
    const wall = new THREE.Mesh(sideWallGeo, wallMat);
    wall.position.set(sx, 5.1, 1);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const dado = new THREE.Mesh(sideDadoGeo, dadoMat);
    dado.position.set(sx - Math.sign(sx) * 0.04, 1.1, 1);
    group.add(dado);
  }

  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, 5.1, 16.5);
  backWall.receiveShadow = true;
  group.add(backWall);

  const roof = new THREE.Mesh(roofGeo, wallMat);
  roof.position.set(0, 10.2, 1);
  roof.castShadow = true;
  group.add(roof);

  // Massive Front Door Header Fascia & Open Bi-Parting Sliding Hangar Doors (z = -15.0)
  // Casts the crisp sun-shadow edge across the hazy hangar entrance!
  const headerFascia = new THREE.Mesh(headerFasciaGeo, steelMat);
  headerFascia.position.set(0, 9.45, -14.9);
  headerFascia.castShadow = true;
  group.add(headerFascia);

  for (const sx of [-1, 1]) {
    // Inner leaf partially tucked back, outer leaf parked along the wide open mouth
    const leafA = new THREE.Mesh(doorPanelGeo, wallMat);
    leafA.position.set(sx * 12.1, 4.3, -14.85);
    leafA.castShadow = true;
    leafA.receiveShadow = true;
    group.add(leafA);

    const leafB = new THREE.Mesh(doorPanelGeo, dadoMat);
    leafB.position.set(sx * 16.2, 4.3, -15.2);
    leafB.castShadow = true;
    group.add(leafB);
  }

  // Clerestory sunset-lit glass strips along side walls
  const clerestoryGeo = new THREE.PlaneGeometry(24, 0.55);
  geometries.push(clerestoryGeo);
  for (const sx of [-13.75, 13.75]) {
    const windowStrip = new THREE.Mesh(clerestoryGeo, sunsetWindowMat);
    windowStrip.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    windowStrip.position.set(sx, 7.6, 1);
    group.add(windowStrip);
  }

  // Instanced Hangar I-Beam Columns, Open-Web Roof Trusses & Suspended Linear LEDs
  const colGeo = new THREE.BoxGeometry(0.42, 10.1, 0.48);
  const chordGeo = new THREE.BoxGeometry(27.6, 0.24, 0.26);
  const webGeo = new THREE.BoxGeometry(0.11, 1.48, 0.14);
  const housingGeo = new THREE.BoxGeometry(4.4, 0.14, 0.46);
  const lightBarGeo = new THREE.BoxGeometry(4.1, 0.06, 0.34);
  geometries.push(colGeo, chordGeo, webGeo, housingGeo, lightBarGeo);

  const bayCount = 6;
  const colInst = new THREE.InstancedMesh(colGeo, steelMat, bayCount * 2);
  const chordInst = new THREE.InstancedMesh(chordGeo, steelMat, bayCount * 2);
  const webInst = new THREE.InstancedMesh(webGeo, steelMat, bayCount * 12);
  const housingInst = new THREE.InstancedMesh(housingGeo, steelMat, bayCount * 2);
  const ledInst = new THREE.InstancedMesh(lightBarGeo, ledMat, bayCount * 2);

  const dummy = new THREE.Object3D();
  let ci = 0;
  let chi = 0;
  let wi = 0;
  let li = 0;

  for (let b = 0; b < bayCount; b++) {
    const z = -11.5 + b * 5.2;
    for (const sx of [-13.55, 13.55]) {
      dummy.position.set(sx, 5.05, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      colInst.setMatrixAt(ci++, dummy.matrix);
    }
    for (const cy of [9.75, 8.65]) {
      dummy.position.set(0, cy, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      chordInst.setMatrixAt(chi++, dummy.matrix);
    }
    for (let d = 0; d < 12; d++) {
      const dx = -11 + d * 2.0;
      dummy.position.set(dx, 9.2, z);
      dummy.rotation.set(0, 0, d % 2 === 0 ? 0.62 : -0.62);
      dummy.updateMatrix();
      webInst.setMatrixAt(wi++, dummy.matrix);
    }
    for (const lx of [-4.2, 4.2]) {
      dummy.position.set(lx, 8.42, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      housingInst.setMatrixAt(li, dummy.matrix);
      dummy.position.set(lx, 8.33, z);
      dummy.updateMatrix();
      ledInst.setMatrixAt(li, dummy.matrix);
      li++;
    }
  }
  colInst.computeBoundingSphere();
  chordInst.computeBoundingSphere();
  webInst.computeBoundingSphere();
  housingInst.computeBoundingSphere();
  ledInst.computeBoundingSphere();
  group.add(colInst, chordInst, webInst, housingInst, ledInst);

  // =========================================================================
  // 3. LIVELY EXTERIOR AIRFIELD: ATC TOWER, T-HANGARS, FUEL ISLAND, WINDSOCK,
  //    TAXIWAY/RUNWAY LIGHTS, FLOODLIGHT MASTS, TREES & HORIZON HILLS
  // =========================================================================
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x4b423a,
    roughness: 0.78,
    metalness: 0.08,
  });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1c,
    emissive: 0xffc670,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.65,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4bd,
    emissive: 0xffae66,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const taxiBlueMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });
  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff4444,
    emissive: 0xff2222,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });
  const windsockOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.72,
    metalness: 0.04,
  });
  const windsockWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.72,
    metalness: 0.04,
  });
  const fuelTankMat = new THREE.MeshStandardMaterial({
    color: 0xe3dfd8,
    roughness: 0.36,
    metalness: 0.52,
  });
  const treeTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x3a2619,
    roughness: 0.95,
    metalness: 0.0,
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const mountainMat = new THREE.MeshStandardMaterial({
    color: 0x382012,
    roughness: 0.95,
    metalness: 0.0,
  });
  materials.push(
    concreteMat,
    towerGlassMat,
    warmGlowMat,
    taxiBlueMat,
    redBeaconMat,
    windsockOrangeMat,
    windsockWhiteMat,
    fuelTankMat,
    treeTrunkMat,
    treeFoliageMat,
    mountainMat
  );

  // 3A. Air Traffic Control Tower (x = -34, z = -66)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(-34, 0, -66);
  const towerBaseGeo = new THREE.BoxGeometry(6.4, 3.6, 6.4);
  const towerShaftGeo = new THREE.CylinderGeometry(2.1, 2.7, 15.5, 8);
  const towerDeckGeo = new THREE.CylinderGeometry(3.8, 3.2, 1.1, 8);
  const towerCabGeo = new THREE.CylinderGeometry(4.1, 3.5, 2.8, 8);
  const towerRoofGeo = new THREE.CylinderGeometry(4.4, 4.2, 0.6, 8);
  const radarMastGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.2, 10);
  const radarBarGeo = new THREE.BoxGeometry(3.4, 0.38, 0.22);
  const obsBeaconGeo = new THREE.SphereGeometry(0.28, 12, 10);
  geometries.push(
    towerBaseGeo,
    towerShaftGeo,
    towerDeckGeo,
    towerCabGeo,
    towerRoofGeo,
    radarMastGeo,
    radarBarGeo,
    obsBeaconGeo
  );

  const tBase = new THREE.Mesh(towerBaseGeo, concreteMat);
  tBase.position.y = 1.8;
  const tShaft = new THREE.Mesh(towerShaftGeo, concreteMat);
  tShaft.position.y = 11.2;
  const tDeck = new THREE.Mesh(towerDeckGeo, steelMat);
  tDeck.position.y = 19.3;
  const tCab = new THREE.Mesh(towerCabGeo, towerGlassMat);
  tCab.position.y = 21.2;
  const tRoof = new THREE.Mesh(towerRoofGeo, steelMat);
  tRoof.position.y = 22.9;
  const rMast = new THREE.Mesh(radarMastGeo, steelMat);
  rMast.position.y = 24.3;
  const radarPivot = new THREE.Group();
  radarPivot.position.y = 25.4;
  const rBar = new THREE.Mesh(radarBarGeo, fuelTankMat);
  radarPivot.add(rBar);
  const obsBeacon = new THREE.Mesh(obsBeaconGeo, redBeaconMat);
  obsBeacon.position.set(2.4, 23.6, 0);
  towerGroup.add(tBase, tShaft, tDeck, tCab, tRoof, rMast, radarPivot, obsBeacon);
  group.add(towerGroup);

  // 3B. Neighboring Aviation T-Hangars & FBO Terminal flanking the apron
  const extHangarGeo = new THREE.BoxGeometry(22, 6.8, 14);
  const extRoofGeo = new THREE.BoxGeometry(22.8, 0.45, 14.8);
  const extDoorGlowGeo = new THREE.PlaneGeometry(11.5, 4.4);
  geometries.push(extHangarGeo, extRoofGeo, extDoorGlowGeo);

  const extHangars: [number, number, number][] = [
    [34, -26, -0.08],
    [60, -29, -0.08],
    [-46, -28, 0.12],
  ];
  for (const [hx, hz, rotY] of extHangars) {
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = rotY;
    const body = new THREE.Mesh(extHangarGeo, wallMat);
    body.position.y = 3.4;
    const hRoof = new THREE.Mesh(extRoofGeo, steelMat);
    hRoof.position.y = 7.0;
    const doorLight = new THREE.Mesh(extDoorGlowGeo, warmGlowMat);
    doorLight.position.set(0, 2.3, -7.08);
    doorLight.rotation.y = Math.PI;
    hg.add(body, hRoof, doorLight);
    group.add(hg);
  }

  // 3C. 100LL Avgas Self-Serve Fuel Island (x = -19.5, z = -26)
  const fuelIsland = new THREE.Group();
  fuelIsland.position.set(-19.5, 0, -26);
  const padGeo = new THREE.BoxGeometry(6.8, 0.22, 3.2);
  const tankCylGeo = new THREE.CylinderGeometry(1.05, 1.05, 4.6, 22);
  const cradleGeo = new THREE.BoxGeometry(0.28, 0.8, 1.8);
  const pumpKioskGeo = new THREE.BoxGeometry(0.85, 1.75, 0.65);
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.95, 10);
  geometries.push(padGeo, tankCylGeo, cradleGeo, pumpKioskGeo, bollardGeo);

  const fPad = new THREE.Mesh(padGeo, concreteMat);
  fPad.position.y = 0.11;
  const fTank = new THREE.Mesh(tankCylGeo, fuelTankMat);
  fTank.rotation.z = Math.PI / 2;
  fTank.position.set(-0.6, 1.75, 0);
  fuelIsland.add(fPad, fTank);
  for (const cx of [-2.0, 0.8]) {
    const cr = new THREE.Mesh(cradleGeo, steelMat);
    cr.position.set(cx, 0.62, 0);
    fuelIsland.add(cr);
  }
  const kiosk = new THREE.Mesh(pumpKioskGeo, dadoMat);
  kiosk.position.set(2.35, 1.05, 0);
  fuelIsland.add(kiosk);
  for (const [bx, bz] of [
    [-3.1, -1.3],
    [3.1, -1.3],
    [-3.1, 1.3],
    [3.1, 1.3],
  ]) {
    const bol = new THREE.Mesh(bollardGeo, taxiYellowMat);
    bol.position.set(bx, 0.58, bz);
    fuelIsland.add(bol);
  }
  group.add(fuelIsland);

  // 3D. Animated Aviation Windsock on Mast (x = 16.5, z = -34)
  const sockMastGroup = new THREE.Group();
  sockMastGroup.position.set(16.5, 0, -34);
  const sockPoleGeo = new THREE.CylinderGeometry(0.05, 0.08, 5.2, 12);
  const sockRingGeo = new THREE.TorusGeometry(0.26, 0.025, 8, 16);
  const sockSegGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.42, 14, 1, true);
  geometries.push(sockPoleGeo, sockRingGeo, sockSegGeo);

  const sockPole = new THREE.Mesh(sockPoleGeo, fuelTankMat);
  sockPole.position.y = 2.6;
  sockMastGroup.add(sockPole);

  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(0, 5.15, 0);
  sockMastGroup.add(windsockPivot);

  const sRing = new THREE.Mesh(sockRingGeo, steelMat);
  sRing.position.set(0, 0, 0.25);
  windsockPivot.add(sRing);

  const sockSegments: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      sockSegGeo,
      i % 2 === 0 ? windsockOrangeMat : windsockWhiteMat
    );
    const scale = 1 - i * 0.13;
    seg.scale.set(scale, 1, scale);
    seg.rotation.x = Math.PI / 2;
    seg.position.set(0, -i * 0.05, 0.46 + i * 0.41);
    windsockPivot.add(seg);
    sockSegments.push(seg);
  }
  group.add(sockMastGroup);

  // 3E. Tarmac Floodlight Poles along apron perimeter
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, 11.5, 10);
  const lampHeadGeo = new THREE.BoxGeometry(1.1, 0.24, 0.35);
  geometries.push(poleGeo, lampHeadGeo);
  for (const [px, pz] of [
    [-26, -42],
    [22, -42],
    [52, -45],
  ]) {
    const p = new THREE.Mesh(poleGeo, steelMat);
    p.position.set(px, 5.75, pz);
    const head = new THREE.Mesh(lampHeadGeo, warmGlowMat);
    head.position.set(px, 11.4, pz + 0.35);
    group.add(p, head);
  }

  // 3F. Instanced Blue Taxiway Edge Lights & Warm White Runway Edge Lights
  const edgeBulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const edgeStakeGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.45, 6);
  geometries.push(edgeBulbGeo, edgeStakeGeo);

  const taxiPositions: [number, number][] = [];
  for (let tx = -110; tx <= 110; tx += 14) {
    if (Math.abs(tx) < 12) continue; // keep hangar lead-out clear
    taxiPositions.push([tx, -54.8]);
    taxiPositions.push([tx, -69.2]);
  }
  const taxiLightsInst = new THREE.InstancedMesh(edgeBulbGeo, taxiBlueMat, taxiPositions.length);
  const taxiStakesInst = new THREE.InstancedMesh(edgeStakeGeo, steelMat, taxiPositions.length);
  taxiPositions.forEach(([tx, tz], idx) => {
    dummy.position.set(tx, 0.44, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    taxiLightsInst.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(tx, 0.2, tz);
    dummy.updateMatrix();
    taxiStakesInst.setMatrixAt(idx, dummy.matrix);
  });
  taxiLightsInst.computeBoundingSphere();
  taxiStakesInst.computeBoundingSphere();
  group.add(taxiLightsInst, taxiStakesInst);

  const rwyPositions: [number, number][] = [];
  for (let rx = -150; rx <= 150; rx += 20) {
    rwyPositions.push([rx, -84.6]);
    rwyPositions.push([rx, -111.4]);
  }
  const rwyLightsInst = new THREE.InstancedMesh(edgeBulbGeo, warmGlowMat, rwyPositions.length);
  rwyPositions.forEach(([rx, rz], idx) => {
    dummy.position.set(rx, 0.36, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.2, 1.2, 1.2);
    dummy.updateMatrix();
    rwyLightsInst.setMatrixAt(idx, dummy.matrix);
  });
  rwyLightsInst.computeBoundingSphere();
  group.add(rwyLightsInst);

  // 3G. Distant Layered Silhouette Tree Line & Low Mountain Horizon Ring (Zero Void!)
  // Multi-tier organic woodland silhouettes (tapered trunks + 3 sculpted foliage canopy tiers)
  const sculptCanopyTier = (radius: number, height: number, radialSegs: number, seedOffset: number) => {
    const geo = new THREE.ConeGeometry(radius, height, radialSegs, 2);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const ang = Math.atan2(vz, vx);
        const organic =
          1 +
          0.14 * Math.sin(ang * 3 + seedOffset) +
          0.08 * Math.cos(ang * 5 - seedOffset * 1.7);
        const droop = vy < 0 ? -0.18 * (r / radius) : 0;
        pos.setXYZ(v, vx * organic, vy + droop, vz * organic);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };

  const treeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 3.6, 7);
  const canopyLowGeo = sculptCanopyTier(3.4, 4.2, 8, 0.4);
  const canopyMidGeo = sculptCanopyTier(2.65, 3.9, 8, 1.9);
  const canopyTopGeo = sculptCanopyTier(1.75, 3.4, 7, 3.4);
  geometries.push(treeTrunkGeo, canopyLowGeo, canopyMidGeo, canopyTopGeo);

  const treeCount = 88;
  const trunksInst = new THREE.InstancedMesh(treeTrunkGeo, treeTrunkMat, treeCount);
  const canopyLowInst = new THREE.InstancedMesh(canopyLowGeo, treeFoliageMat, treeCount);
  const canopyMidInst = new THREE.InstancedMesh(canopyMidGeo, treeFoliageMat, treeCount);
  const canopyTopInst = new THREE.InstancedMesh(canopyTopGeo, treeFoliageMat, treeCount);

  const lowPalette = [0x1c2618, 0x232a18, 0x1a2117, 0x2a2917];
  const midPalette = [0x24311d, 0x2d341c, 0x212b1b, 0x35311b];
  const topPalette = [0x2e3b21, 0x3a3c1f, 0x29331f, 0x453b1f];
  const treeCol = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const t = i / treeCount;
    const x = -192 + t * 384 + Math.sin(i * 19.3) * 6.5;
    const z = -138 - (i % 5) * 9.5 - Math.abs(Math.cos(i * 7.1)) * 22;
    const s = 0.78 + ((i * 37) % 100) / 135;
    const widthVar = 0.88 + ((i * 53) % 100) / 360;
    const heightVar = 0.86 + ((i * 29) % 100) / 280;
    const yaw = i * 0.85;
    const groundY = -0.06;

    // Grounded tapered trunk
    dummy.position.set(x, groundY + 1.75 * s * heightVar, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(s * 0.9, s * heightVar, s * 0.9);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    // Lower wide canopy tier
    dummy.position.set(x, groundY + (2.75 + 0.35 * heightVar) * s, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(s * widthVar, s * heightVar, s * widthVar);
    dummy.updateMatrix();
    canopyLowInst.setMatrixAt(i, dummy.matrix);
    treeCol.setHex(lowPalette[i % lowPalette.length]);
    canopyLowInst.setColorAt(i, treeCol);

    // Mid offset canopy tier
    const midOffX = Math.sin(i * 4.3) * 0.32 * s;
    const midOffZ = Math.cos(i * 4.3) * 0.32 * s;
    dummy.position.set(x + midOffX, groundY + (4.75 + 0.45 * heightVar) * s, z + midOffZ);
    dummy.rotation.set(0, yaw + 0.65, 0);
    dummy.scale.set(s * widthVar * 0.98, s * heightVar * 1.02, s * widthVar * 0.98);
    dummy.updateMatrix();
    canopyMidInst.setMatrixAt(i, dummy.matrix);
    treeCol.setHex(midPalette[i % midPalette.length]);
    canopyMidInst.setColorAt(i, treeCol);

    // Upper silhouette crown tier (warmer golden-hour rim tint)
    dummy.position.set(x - midOffX * 0.5, groundY + (6.6 + 0.55 * heightVar) * s, z - midOffZ * 0.5);
    dummy.rotation.set(0, yaw + 1.45, 0);
    dummy.scale.set(s * widthVar * 0.92, s * heightVar * 1.08, s * widthVar * 0.92);
    dummy.updateMatrix();
    canopyTopInst.setMatrixAt(i, dummy.matrix);
    treeCol.setHex(topPalette[i % topPalette.length]);
    canopyTopInst.setColorAt(i, treeCol);
  }
  trunksInst.computeBoundingSphere();
  canopyLowInst.computeBoundingSphere();
  canopyMidInst.computeBoundingSphere();
  canopyTopInst.computeBoundingSphere();
  group.add(trunksInst, canopyLowInst, canopyMidInst, canopyTopInst);

  // Distant low mountain/hill ridge silhouettes encircling the sunset horizon
  const ridgeGeo = new THREE.CylinderGeometry(245, 255, 24, 72, 1, true);
  const posAttr = ridgeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y > 0) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const ang = Math.atan2(x, z);
      // Keep the direct setting-sun azimuth low so the sun sits right over a graceful valley
      const valley = 1 - 0.62 * Math.exp(-Math.pow(ang + Math.PI - 0.18, 2) * 3.5);
      const peak =
        (Math.sin(ang * 5.0) * 6.0 +
          Math.cos(ang * 11.0 + 1.2) * 3.8 +
          Math.sin(ang * 19.0) * 1.5) *
        valley;
      posAttr.setY(i, Math.max(2.0, 10.2 + peak));
    }
  }
  ridgeGeo.computeVertexNormals();
  geometries.push(ridgeGeo);
  const mountainRing = new THREE.Mesh(ridgeGeo, mountainMat);
  mountainRing.position.set(0, 5.5, -20);
  mountainRing.material.side = THREE.BackSide;
  group.add(mountainRing);

  // =========================================================================
  // 4. GROUNDED HANGAR SUPPORT PROPS (Chocks, Tool Chest, Towbar)
  // =========================================================================
  const chockShape = new THREE.Shape();
  chockShape.moveTo(-0.11, 0);
  chockShape.lineTo(0.11, 0);
  chockShape.lineTo(0.02, 0.14);
  chockShape.lineTo(-0.02, 0.14);
  chockShape.closePath();
  const chockGeo = new THREE.ExtrudeGeometry(chockShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  chockGeo.translate(0, 0, -0.12);
  geometries.push(chockGeo);

  const rubberChockMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    roughness: 0.88,
    metalness: 0.05,
  });
  const chockStripeMat = new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    roughness: 0.45,
    metalness: 0.1,
  });
  materials.push(rubberChockMat, chockStripeMat);

  for (const [cx, cz] of [
    [-1.26, 0.16],
    [-1.26, 0.76],
    [1.26, 0.16],
    [1.26, 0.76],
  ]) {
    const chock = new THREE.Mesh(chockGeo, rubberChockMat);
    chock.rotation.y = Math.PI / 2;
    chock.position.set(cx, 0, cz);
    chock.castShadow = true;
    group.add(chock);
  }

  const chestGroup = new THREE.Group();
  chestGroup.position.set(11.4, 0, 2.2);
  const chestBodyGeo = new THREE.BoxGeometry(1.15, 0.96, 0.56);
  const drawerPullGeo = new THREE.BoxGeometry(0.98, 0.025, 0.03);
  const casterGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16);
  geometries.push(chestBodyGeo, drawerPullGeo, casterGeo);

  const chestBody = new THREE.Mesh(chestBodyGeo, steelMat);
  chestBody.position.set(0, 0.58, 0);
  chestBody.castShadow = true;
  chestGroup.add(chestBody);
  for (let d = 0; d < 5; d++) {
    const pull = new THREE.Mesh(drawerPullGeo, chockStripeMat);
    pull.position.set(0, 0.24 + d * 0.16, -0.29);
    chestGroup.add(pull);
  }
  for (const [wx, wz] of [
    [-0.48, -0.2],
    [0.48, -0.2],
    [-0.48, 0.2],
    [0.48, 0.2],
  ]) {
    const caster = new THREE.Mesh(casterGeo, rubberChockMat);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(wx, 0.055, wz);
    chestGroup.add(caster);
  }
  chestGroup.rotation.y = -Math.PI / 2;
  group.add(chestGroup);

  const towShaftGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.55, 12);
  const towHandleGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.36, 12);
  geometries.push(towShaftGeo, towHandleGeo);
  const towGroup = new THREE.Group();
  towGroup.position.set(-2.35, 0.02, -3.4);
  towGroup.rotation.y = 0.22;
  const towShaft = new THREE.Mesh(towShaftGeo, chockStripeMat);
  towShaft.rotation.x = Math.PI / 2;
  towGroup.add(towShaft);
  const towHandle = new THREE.Mesh(towHandleGeo, rubberChockMat);
  towHandle.rotation.z = Math.PI / 2;
  towHandle.position.set(0, 0, -0.78);
  towGroup.add(towHandle);
  group.add(towGroup);

  // =========================================================================
  // 5. LIVELY AVIATION MAINTENANCE HANGAR EQUIPMENT & INTERIOR PROPS
  // =========================================================================
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe6b422,
    roughness: 0.42,
    metalness: 0.25,
  });
  const fireRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.36,
    metalness: 0.32,
  });
  const drumBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    roughness: 0.44,
    metalness: 0.52,
  });
  const woodBenchMat = new THREE.MeshStandardMaterial({
    color: 0x8b6342,
    roughness: 0.74,
    metalness: 0.04,
  });
  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: 0xbec4cc,
    roughness: 0.34,
    metalness: 0.82,
  });
  const officeGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd8b0,
    emissive: 0xffa65e,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.25,
  });
  materials.push(
    safetyYellowMat,
    fireRedMat,
    drumBlueMat,
    woodBenchMat,
    brushedAlumMat,
    officeGlassMat
  );

  // 5A. 28V Ground Power Unit (GPU) Cart + Shore Power Cable (x = 5.4, z = -4.2)
  const gpuGroup = new THREE.Group();
  gpuGroup.position.set(5.4, 0, -4.2);
  gpuGroup.rotation.y = -0.45;
  const gpuBodyGeo = new THREE.BoxGeometry(1.18, 0.78, 0.76);
  const gpuHoodGeo = new THREE.BoxGeometry(0.95, 0.22, 0.68);
  const gpuWheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.11, 16);
  const gpuHandleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.85, 10);
  const gpuGaugeGeo = new THREE.PlaneGeometry(0.36, 0.24);
  geometries.push(gpuBodyGeo, gpuHoodGeo, gpuWheelGeo, gpuHandleGeo, gpuGaugeGeo);

  const gpuBody = new THREE.Mesh(gpuBodyGeo, safetyYellowMat);
  gpuBody.position.set(0, 0.56, 0);
  gpuBody.castShadow = true;
  gpuBody.receiveShadow = true;
  const gpuHood = new THREE.Mesh(gpuHoodGeo, dadoMat);
  gpuHood.position.set(0.04, 1.04, 0);
  gpuHood.castShadow = true;
  const gpuPanel = new THREE.Mesh(gpuGaugeGeo, officeGlassMat);
  gpuPanel.position.set(-0.595, 0.68, 0);
  gpuPanel.rotation.y = -Math.PI / 2;
  gpuGroup.add(gpuBody, gpuHood, gpuPanel);
  for (const [wx, wz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ]) {
    const wh = new THREE.Mesh(gpuWheelGeo, rubberChockMat);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(wx, 0.18, wz);
    wh.castShadow = true;
    gpuGroup.add(wh);
  }
  const gpuHandle = new THREE.Mesh(gpuHandleGeo, steelMat);
  gpuHandle.rotation.z = 0.55;
  gpuHandle.position.set(0.84, 0.46, 0);
  gpuGroup.add(gpuHandle);
  group.add(gpuGroup);

  // Curved Heavy-Duty Shore Power Cable snaking cleanly on concrete from GPU up into the 28V external power receptacle
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.85, 0.42, -3.9),
    new THREE.Vector3(4.05, 0.04, -3.45),
    new THREE.Vector3(2.85, 0.035, -2.95),
    new THREE.Vector3(1.55, 0.035, -2.15),
    new THREE.Vector3(0.88, 0.28, -1.74),
    new THREE.Vector3(0.68, 0.92, -1.64),
    new THREE.Vector3(0.57, 1.24, -1.62),
  ]);
  const cableGeo = new THREE.TubeGeometry(cableCurve, 36, 0.024, 8, false);
  const plugGeo = new THREE.BoxGeometry(0.11, 0.09, 0.09);
  geometries.push(cableGeo, plugGeo);
  const gpuCable = new THREE.Mesh(cableGeo, rubberChockMat);
  gpuCable.castShadow = true;
  const gpuPlug = new THREE.Mesh(plugGeo, safetyYellowMat);
  gpuPlug.position.set(0.57, 1.24, -1.62);
  gpuPlug.castShadow = true;
  group.add(gpuCable, gpuPlug);

  // 5B. Mobile Aviation Maintenance Workstand / Rolling Step Ladder (x = -6.7, z = -1.7)
  const standGroup = new THREE.Group();
  standGroup.position.set(-6.7, 0, -1.7);
  standGroup.rotation.y = 0.35;
  const standTopGeo = new THREE.BoxGeometry(1.15, 0.06, 0.85);
  const standStepGeo = new THREE.BoxGeometry(1.05, 0.04, 0.24);
  const standLegGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.38, 8);
  const standRailVGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8);
  const standRailHGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.15, 8);
  const standStringerGeo = new THREE.BoxGeometry(0.055, 1.66, 0.11);
  const standRunnerGeo = new THREE.BoxGeometry(0.055, 0.06, 1.72);
  const standSideRailGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 8);
  const standStairRailGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.66, 8);
  geometries.push(
    standTopGeo,
    standStepGeo,
    standLegGeo,
    standRailVGeo,
    standRailHGeo,
    standStringerGeo,
    standRunnerGeo,
    standSideRailGeo,
    standStairRailGeo
  );

  const sTop = new THREE.Mesh(standTopGeo, brushedAlumMat);
  sTop.position.set(0, 1.38, -0.15);
  sTop.castShadow = true;
  standGroup.add(sTop);
  for (let st = 0; st < 4; st++) {
    const step = new THREE.Mesh(standStepGeo, brushedAlumMat);
    step.position.set(0, 0.28 + st * 0.28, 0.98 - st * 0.26);
    step.castShadow = true;
    standGroup.add(step);
  }
  for (const [lx, lz] of [
    [-0.54, -0.54],
    [0.54, -0.54],
    [-0.54, 0.24],
    [0.54, 0.24],
  ]) {
    const leg = new THREE.Mesh(standLegGeo, safetyYellowMat);
    leg.position.set(lx, 0.69, lz);
    leg.castShadow = true;
    standGroup.add(leg);
  }
  // Angled side stair stringer rails, floor runners & safety handrails grounding all 4 steps
  for (const sx of [-0.54, 0.54]) {
    const stringer = new THREE.Mesh(standStringerGeo, safetyYellowMat);
    stringer.position.set(sx, 0.70, 0.68);
    stringer.rotation.x = -0.605;
    stringer.castShadow = true;
    standGroup.add(stringer);

    const runner = new THREE.Mesh(standRunnerGeo, safetyYellowMat);
    runner.position.set(sx, 0.04, 0.30);
    runner.castShadow = true;
    standGroup.add(runner);

    const rvBack = new THREE.Mesh(standRailVGeo, safetyYellowMat);
    rvBack.position.set(sx, 1.85, -0.54);
    standGroup.add(rvBack);

    const rvFront = new THREE.Mesh(standRailVGeo, safetyYellowMat);
    rvFront.position.set(sx, 1.85, 0.24);
    standGroup.add(rvFront);

    const topSideRail = new THREE.Mesh(standSideRailGeo, safetyYellowMat);
    topSideRail.rotation.x = Math.PI / 2;
    topSideRail.position.set(sx, 2.32, -0.15);
    standGroup.add(topSideRail);

    const stairHandrail = new THREE.Mesh(standStairRailGeo, safetyYellowMat);
    stairHandrail.position.set(sx, 1.56, 0.68);
    stairHandrail.rotation.x = -0.605;
    standGroup.add(stairHandrail);
  }
  const rh = new THREE.Mesh(standRailHGeo, safetyYellowMat);
  rh.rotation.z = Math.PI / 2;
  rh.position.set(0, 2.32, -0.54);
  standGroup.add(rh);
  group.add(standGroup);

  // 5C. Stainless Engine Oil Drip Pan directly under the Lycoming IO-360 engine
  const dripPanGeo = new THREE.BoxGeometry(0.76, 0.04, 0.62);
  const oilPoolGeo = new THREE.PlaneGeometry(0.68, 0.54);
  geometries.push(dripPanGeo, oilPoolGeo);
  const dripPan = new THREE.Mesh(dripPanGeo, brushedAlumMat);
  dripPan.position.set(0, 0.02, -2.42);
  dripPan.receiveShadow = true;
  const oilPool = new THREE.Mesh(oilPoolGeo, rubberChockMat);
  oilPool.rotation.x = -Math.PI / 2;
  oilPool.position.set(0, 0.043, -2.42);
  group.add(dripPan, oilPool);

  // 5D. Rolling Aviation Service Cart (x = 7.4, z = 0.8) + 55-Gallon Oil Drum & Pump (x = 11.8, z = -2.4)
  const cartGroup = new THREE.Group();
  cartGroup.position.set(7.4, 0, 0.8);
  cartGroup.rotation.y = -0.35;
  const shelfGeo = new THREE.BoxGeometry(0.95, 0.045, 0.56);
  const cartPostGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.86, 8);
  const oilQuartGeo = new THREE.CylinderGeometry(0.045, 0.048, 0.21, 10);
  geometries.push(shelfGeo, cartPostGeo, oilQuartGeo);
  for (const sy of [0.22, 0.86]) {
    const sh = new THREE.Mesh(shelfGeo, fireRedMat);
    sh.position.y = sy;
    sh.castShadow = true;
    cartGroup.add(sh);
  }
  for (const [px, pz] of [
    [-0.44, -0.24],
    [0.44, -0.24],
    [-0.44, 0.24],
    [0.44, 0.24],
  ]) {
    const cp = new THREE.Mesh(cartPostGeo, steelMat);
    cp.position.set(px, 0.45, pz);
    cartGroup.add(cp);
  }
  for (let q = 0; q < 4; q++) {
    const qt = new THREE.Mesh(oilQuartGeo, q % 2 === 0 ? drumBlueMat : safetyYellowMat);
    qt.position.set(-0.26 + q * 0.14, 0.98, -0.08);
    cartGroup.add(qt);
  }
  group.add(cartGroup);

  const drumGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.92, 20);
  const pumpStemGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.46, 10);
  geometries.push(drumGeo, pumpStemGeo);
  for (const [dx, dz, mat] of [
    [11.8, -2.4, drumBlueMat],
    [12.5, -3.1, dadoMat],
  ] as const) {
    const drum = new THREE.Mesh(drumGeo, mat);
    drum.position.set(dx, 0.46, dz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);
  }
  const pumpStem = new THREE.Mesh(pumpStemGeo, brushedAlumMat);
  pumpStem.position.set(11.8, 1.15, -2.4);
  group.add(pumpStem);

  // 5E. Maintenance Workbench & Wall-Mounted Display Propeller (right wall x = 12.6..13.7)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(12.6, 0, 5.2);
  const benchTopGeo = new THREE.BoxGeometry(0.95, 0.07, 3.2);
  const benchLegGeo = new THREE.BoxGeometry(0.08, 0.88, 0.08);
  const testerBoxGeo = new THREE.BoxGeometry(0.36, 0.26, 0.42);
  geometries.push(benchTopGeo, benchLegGeo, testerBoxGeo);
  const bTop = new THREE.Mesh(benchTopGeo, woodBenchMat);
  bTop.position.set(0, 0.91, 0);
  bTop.castShadow = true;
  benchGroup.add(bTop);
  for (const [bx, bz] of [
    [-0.4, -1.45],
    [0.4, -1.45],
    [-0.4, 1.45],
    [0.4, 1.45],
  ]) {
    const bl = new THREE.Mesh(benchLegGeo, steelMat);
    bl.position.set(bx, 0.44, bz);
    benchGroup.add(bl);
  }
  const tester = new THREE.Mesh(testerBoxGeo, dadoMat);
  tester.position.set(0.1, 1.07, -0.75);
  benchGroup.add(tester);
  group.add(benchGroup);

  // Wall-mounted display propeller on right hangar wall
  const wallPropGeo = new THREE.BoxGeometry(0.04, 0.14, 1.92);
  const wallPropHubGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16);
  geometries.push(wallPropGeo, wallPropHubGeo);
  const wallProp = new THREE.Mesh(wallPropGeo, brushedAlumMat);
  wallProp.position.set(13.72, 3.4, -0.5);
  wallProp.rotation.x = 0.22;
  const wallHub = new THREE.Mesh(wallPropHubGeo, steelMat);
  wallHub.rotation.z = Math.PI / 2;
  wallHub.position.set(13.70, 3.4, -0.5);
  group.add(wallProp, wallHub);

  // 5F. Wheeled Flight-Line Class-B Fire Extinguisher (x = -11.4, z = -10.2) & Doorway Cones
  const extGroup = new THREE.Group();
  extGroup.position.set(-11.4, 0, -10.2);
  const extTankGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.92, 16);
  const extWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16);
  geometries.push(extTankGeo, extWheelGeo);
  const extTank = new THREE.Mesh(extTankGeo, fireRedMat);
  extTank.position.set(0, 0.62, 0);
  extTank.rotation.x = -0.18;
  extTank.castShadow = true;
  extGroup.add(extTank);
  for (const wx of [-0.24, 0.24]) {
    const ew = new THREE.Mesh(extWheelGeo, rubberChockMat);
    ew.rotation.z = Math.PI / 2;
    ew.position.set(wx, 0.24, 0.1);
    extGroup.add(ew);
  }
  group.add(extGroup);

  // Reflective Aviation Safety Cones framing the open hangar doorway
  const coneBaseGeo = new THREE.BoxGeometry(0.36, 0.04, 0.36);
  const coneBodyGeo = new THREE.ConeGeometry(0.14, 0.56, 14);
  const coneBandGeo = new THREE.CylinderGeometry(0.072, 0.095, 0.11, 14);
  geometries.push(coneBaseGeo, coneBodyGeo, coneBandGeo);
  for (const [cx, cz] of [
    [-7.3, -11.6],
    [7.3, -11.6],
    [-6.6, -5.8],
    [6.6, -5.8],
  ]) {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    const cb = new THREE.Mesh(coneBaseGeo, rubberChockMat);
    cb.position.y = 0.02;
    const cBody = new THREE.Mesh(coneBodyGeo, windsockOrangeMat);
    cBody.position.y = 0.32;
    cBody.castShadow = true;
    const cBand = new THREE.Mesh(coneBandGeo, chockStripeMat);
    cBand.position.y = 0.36;
    cg.add(cb, cBody, cBand);
    group.add(cg);
  }

  // 5G. Left-Wall Parts Shelving Rack (x = -12.6, z = 6.2) & FBO Back-Wall Mezzanine Office Window
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-12.6, 0, 6.2);
  const rackShelfGeo = new THREE.BoxGeometry(0.75, 0.04, 3.4);
  const rackCrateGeo = new THREE.BoxGeometry(0.55, 0.36, 0.65);
  const spareTireGeo = new THREE.TorusGeometry(0.22, 0.085, 10, 18);
  geometries.push(rackShelfGeo, rackCrateGeo, spareTireGeo);
  for (const ry of [0.35, 1.15, 1.95, 2.75]) {
    const rs = new THREE.Mesh(rackShelfGeo, steelMat);
    rs.position.y = ry;
    rackGroup.add(rs);
  }
  for (let c = 0; c < 3; c++) {
    const crate = new THREE.Mesh(rackCrateGeo, c === 1 ? drumBlueMat : dadoMat);
    crate.position.set(0, 1.35, -1.0 + c * 0.95);
    rackGroup.add(crate);
  }
  for (let st = 0; st < 2; st++) {
    const tire = new THREE.Mesh(spareTireGeo, rubberChockMat);
    tire.position.set(0, 0.64, -0.75 + st * 0.55);
    tire.rotation.y = Math.PI / 2;
    rackGroup.add(tire);
  }
  group.add(rackGroup);

  // Back-wall FBO Crew Briefing / Dispatch Mezzanine Illuminated Window (visible in Nose 3/4 view)
  const mezzFrameGeo = new THREE.BoxGeometry(10.8, 2.6, 0.24);
  const mezzGlassGeo = new THREE.PlaneGeometry(10.2, 2.15);
  const mezzMullionGeo = new THREE.BoxGeometry(0.08, 2.2, 0.28);
  geometries.push(mezzFrameGeo, mezzGlassGeo, mezzMullionGeo);
  const mFrame = new THREE.Mesh(mezzFrameGeo, steelMat);
  mFrame.position.set(0, 5.4, 16.62);
  const mGlass = new THREE.Mesh(mezzGlassGeo, officeGlassMat);
  mGlass.position.set(0, 5.4, 16.48);
  mGlass.rotation.y = Math.PI;
  group.add(mFrame, mGlass);
  for (const mx of [-3.4, 0, 3.4]) {
    const mul = new THREE.Mesh(mezzMullionGeo, steelMat);
    mul.position.set(mx, 5.4, 16.56);
    group.add(mul);
  }

  return {
    group,
    update: (timeSec: number, windDirectionDeg: number, windSpeedKts: number) => {
      // Rotate ATC tower surveillance radar continuously
      radarPivot.rotation.y = timeSec * 1.15;
      // Pulse red obstruction beacon smoothly
      redBeaconMat.emissiveIntensity = 1.2 + 2.2 * Math.max(0, Math.sin(timeSec * 2.8));
      // Point and animate windsock with live wind speed & heading
      const windRad = THREE.MathUtils.degToRad(windDirectionDeg);
      const lift = Math.min(1, windSpeedKts / 15);
      windsockPivot.rotation.y = windRad + Math.sin(timeSec * 1.6) * 0.08;
      sockSegments.forEach((seg, idx) => {
        const droop = (1 - lift) * 0.14 * (idx + 1);
        const flutter = Math.sin(timeSec * (3.5 + lift * 4.0) - idx * 0.9) * (0.02 + lift * 0.04);
        seg.position.y = -droop + flutter;
      });
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
