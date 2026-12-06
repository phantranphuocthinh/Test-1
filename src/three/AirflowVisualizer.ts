import * as THREE from 'three';
import { AircraftState, GraphicsQuality } from '../core/AircraftState';
import {
  AIRFLOW_GEOM,
  evaluateLocalCp,
  getWingSectionAtSpan,
  integrateStreamlineRK4,
  projectOutsideAircraftSurface,
  sampleAirflowVelocity,
  StreamlineSample,
} from '../systems/AirflowField';
import { ProceduralTextureSet } from './proceduralTextures';

const MAX_STREAK_PARTICLES = 3600;
const STREAMLINE_STEPS = 60;
const MAX_VECTORS = 210; // 7 x 5 x 6 grid
const SLIPSTREAM_HELICES = 8;
const SLIPSTREAM_SEGMENTS = 44;
const VORTEX_RIBBONS = 6;
const VORTEX_SEGMENTS = 64;
const TURB_RIBBONS = 10;
const TURB_SEGMENTS = 24;

// Carefully engineered 38 aerodynamic streamline seeds hugging the nose, windshield,
// wing root, inboard flaps (upper + lower pairs), outboard ailerons, and wingtips
const STREAMLINE_SEEDS: [number, number, number][] = (() => {
  const seeds: [number, number, number][] = [];
  // Centerline nose -> windshield -> roof -> tailcone -> vertical fin
  seeds.push([0.0, 1.38, -5.2]);
  seeds.push([0.0, 1.78, -5.2]);
  seeds.push([0.0, 2.18, -5.2]);
  seeds.push([-0.34, 1.48, -5.2]);
  seeds.push([0.34, 1.48, -5.2]);
  // Inboard wing & flap span stations (upper & lower camber pairs)
  for (const sx of [-2.4, -1.75, -1.15, 1.15, 1.75, 2.4]) {
    seeds.push([sx, 2.18, -4.6]); // splits over upper wing camber
    seeds.push([sx, 1.96, -4.6]); // flows along lower wing & deflected flap jet
  }
  // Mid-to-outboard wing & aileron span stations (upper & lower pairs)
  for (const sx of [-4.55, -3.75, -3.05, 3.05, 3.75, 4.55]) {
    seeds.push([sx, 2.26, -4.5]);
    seeds.push([sx, 2.02, -4.5]);
  }
  // Wingtip vortex roll-up seeds
  for (const sx of [-5.35, -5.05, 5.05, 5.35]) {
    seeds.push([sx, 2.24, -4.2]);
  }
  // Under-wing fuselage & strut wash
  for (const sx of [-1.4, -0.78, 0.78, 1.4]) {
    seeds.push([sx, 1.32, -4.8]);
  }
  return seeds;
})();

const STREAMLINE_COUNT = STREAMLINE_SEEDS.length;

// Pre-allocated scratch helpers (zero per-frame GC)
const _vel = { x: 0, y: 0, z: 0 };
const _velMid = { x: 0, y: 0, z: 0 };
const _posTmp = { x: 0, y: 0, z: 0 };
const _dummy = new THREE.Object3D();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _col = new THREE.Color();
const _streamSamples: StreamlineSample[] = [];

/**
 * High-contrast aerospace aerodynamics colormap:
 * Deep cobalt (stagnation / slow) -> Electric cyan (freestream) ->
 * Luminous emerald-mint (accelerated wing suction) -> Warm amber-coral (high-energy propwash).
 */
function velocityToAeroColor(speedMs: number, vInfMs: number, out: THREE.Color): THREE.Color {
  const ratio = speedMs / Math.max(3.2, vInfMs);
  const t = Math.max(0, Math.min(1, (ratio - 0.52) / 1.55));
  if (t < 0.35) {
    const k = t / 0.35;
    out.setRGB(0.08 + k * 0.04, 0.42 + k * 0.46, 0.98);
  } else if (t < 0.72) {
    const k = (t - 0.35) / 0.37;
    out.setRGB(0.12 + k * 0.26, 0.88 + k * 0.10, 0.98 - k * 0.30);
  } else {
    const k = (t - 0.72) / 0.28;
    out.setRGB(0.38 + k * 0.60, 0.98 - k * 0.16, 0.68 - k * 0.52);
  }
  return out;
}

/**
 * Maps incompressible Bernoulli pressure coefficient Cp (-1.4 suction -> +0.9 stagnation)
 * to aerodynamic pressure contour colors.
 */
function cpToColor(cp: number, out: THREE.Color): THREE.Color {
  // Suction (-1.4): deep electric cyan-blue; Neutral (0): teal-white; Stagnation (+0.9): vivid amber-red
  const t = Math.max(0, Math.min(1, (cp + 1.2) / 2.1));
  if (t < 0.45) {
    const k = t / 0.45;
    out.setRGB(0.08 + k * 0.18, 0.45 + k * 0.48, 0.98 - k * 0.18);
  } else if (t < 0.72) {
    const k = (t - 0.45) / 0.27;
    out.setRGB(0.26 + k * 0.68, 0.93 - k * 0.08, 0.80 - k * 0.56);
  } else {
    const k = (t - 0.72) / 0.28;
    out.setRGB(0.94 + k * 0.06, 0.85 - k * 0.58, 0.24 - k * 0.16);
  }
  return out;
}

/**
 * Real-Time Surface-Coupled 3D Airflow & Wind-Tunnel Visualizer:
 *  1. 3,600 motion-aligned 3D velocity streak comets (RK2 advected & clamped to airframe skin)
 *  2. 38 RK4-integrated aerodynamic streamlines with custom animated flow-pulse shader & Bernoulli colors
 *  3. Instanced 3D velocity vector arrows
 *  4. Surface-hugging helical propeller slipstream ribbons
 *  5. Downwash-coupled counter-rotating wingtip vortex helices
 *  6. Live Bernoulli pressure coefficient (Cp) contour skin over both NACA 2412 wings
 *  7. Divergence-free turbulence eddy ribbons
 */
export class AirflowVisualizer {
  public readonly root: THREE.Group;

  // 1. Velocity-Aligned 3D Airflow Streak Comets (LineSegments: 2 vertices per particle)
  private readonly streakLines: THREE.LineSegments;
  private readonly streakGeo: THREE.BufferGeometry;
  private readonly streakMat: THREE.LineBasicMaterial;
  private readonly streakPos: Float32Array;
  private readonly streakCol: Float32Array;
  private readonly particleX: Float32Array;
  private readonly particleY: Float32Array;
  private readonly particleZ: Float32Array;
  private readonly particleAge: Float32Array;
  private readonly particleMaxAge: Float32Array;
  private activeParticleCount = 2400;

  // 2. Real-Time RK4 Streamlines with Animated Flow-Pulse GLSL Shader
  private readonly streamlinesGroup: THREE.Group;
  private readonly streamlineLines: THREE.Line[] = [];
  private readonly streamlineShaderMat: THREE.ShaderMaterial;

  // 3. Instanced Velocity Vector Arrows
  private readonly vectorInst: THREE.InstancedMesh;
  private readonly vectorGeo: THREE.BufferGeometry;
  private readonly vectorMat: THREE.MeshBasicMaterial;
  private readonly vectorCoords: [number, number, number][] = [];

  // 4. Helical Propeller Slipstream Ribbons
  private readonly slipstreamGroup: THREE.Group;
  private readonly slipstreamLines: THREE.Line[] = [];
  private readonly slipstreamMat: THREE.LineBasicMaterial;

  // 5. Counter-Rotating Wingtip Vortices
  private readonly vortexGroup: THREE.Group;
  private readonly vortexLines: THREE.Line[] = [];
  private readonly vortexMat: THREE.LineBasicMaterial;

  // 6. Turbulence Eddy Ribbons
  private readonly turbGroup: THREE.Group;
  private readonly turbLines: THREE.Line[] = [];
  private readonly turbMat: THREE.LineBasicMaterial;

  // 7. Fitted NACA 2412 Wing Surface Pressure (Cp) Contour Overlay
  private readonly pressureGroup: THREE.Group;
  private readonly pressureMeshes: { mesh: THREE.Mesh; side: -1 | 1; gridU: number; gridS: number }[] = [];
  private readonly pressureMat: THREE.MeshBasicMaterial;

  private fieldRefreshTimer = 1.0; // force immediate first-frame integration
  private lastWindDeg = 0;

  constructor(_textures: ProceduralTextureSet) {
    this.root = new THREE.Group();
    this.root.name = 'Airflow_WindTunnel_Visualizer';
    this.root.visible = false;

    // --- 1. Motion-Aligned 3D Airflow Streak Comets ---
    this.particleX = new Float32Array(MAX_STREAK_PARTICLES);
    this.particleY = new Float32Array(MAX_STREAK_PARTICLES);
    this.particleZ = new Float32Array(MAX_STREAK_PARTICLES);
    this.particleAge = new Float32Array(MAX_STREAK_PARTICLES);
    this.particleMaxAge = new Float32Array(MAX_STREAK_PARTICLES);
    this.streakPos = new Float32Array(MAX_STREAK_PARTICLES * 6);
    this.streakCol = new Float32Array(MAX_STREAK_PARTICLES * 6);

    for (let i = 0; i < MAX_STREAK_PARTICLES; i++) {
      this.respawnParticle(i, false, false, 3.0, 0);
      this.particleAge[i] = Math.random() * this.particleMaxAge[i];
    }

    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3));
    this.streakGeo.setAttribute('color', new THREE.BufferAttribute(this.streakCol, 3));
    this.streakGeo.setDrawRange(0, this.activeParticleCount * 2);

    this.streakMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.streakLines = new THREE.LineSegments(this.streakGeo, this.streakMat);
    this.streakLines.frustumCulled = false;
    this.streakLines.renderOrder = 5;
    this.root.add(this.streakLines);

    // --- 2. RK4 Surface-Coupled 3D Streamlines with Animated Flow Pulses ---
    this.streamlinesGroup = new THREE.Group();
    this.streamlineShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uFlowSpeed: { value: 6.0 },
        uMaxArc: { value: 12.6 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute float aArc;
        varying vec3 vColor;
        varying float vArc;
        void main() {
          vColor = color;
          vArc = aArc;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uFlowSpeed;
        uniform float uMaxArc;
        varying vec3 vColor;
        varying float vArc;
        void main() {
          // Animated luminous velocity packets gliding along each aerodynamic streamline
          float phase = fract(vArc * 0.24 - uTime * (0.45 + uFlowSpeed * 0.065));
          float pulse = smoothstep(0.0, 0.14, phase) * (1.0 - smoothstep(0.14, 0.55, phase));
          // Fade smoothly at upstream & far downstream ends
          float endFade = smoothstep(0.0, 1.1, vArc) * (1.0 - smoothstep(uMaxArc - 2.6, uMaxArc, vArc));
          vec3 col = mix(vColor, vec3(0.92, 0.99, 1.0), pulse * 0.55);
          float alpha = (0.52 + 0.44 * pulse) * endFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    for (let i = 0; i < STREAMLINE_COUNT; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAMLINE_STEPS * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(STREAMLINE_STEPS * 3), 3));
      geo.setAttribute('aArc', new THREE.BufferAttribute(new Float32Array(STREAMLINE_STEPS), 1));
      const line = new THREE.Line(geo, this.streamlineShaderMat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      this.streamlineLines.push(line);
      this.streamlinesGroup.add(line);
    }
    this.root.add(this.streamlinesGroup);

    // --- 3. Instanced Velocity Vector Arrows ---
    this.vectorGeo = new THREE.ConeGeometry(0.036, 0.24, 6);
    this.vectorGeo.translate(0, 0.12, 0);
    this.vectorMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
    });
    this.vectorInst = new THREE.InstancedMesh(this.vectorGeo, this.vectorMat, MAX_VECTORS);
    this.vectorInst.frustumCulled = false;

    for (let ix = -3; ix <= 3; ix++) {
      for (let iy = 0; iy < 5; iy++) {
        for (let iz = 0; iz < 6; iz++) {
          this.vectorCoords.push([ix * 2.0, 0.85 + iy * 0.75, -4.5 + iz * 1.95]);
        }
      }
    }
    this.root.add(this.vectorInst);

    // --- 4. Helical Propeller Slipstream Ribbons ---
    this.slipstreamGroup = new THREE.Group();
    this.slipstreamMat = new THREE.LineBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.82,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    for (let i = 0; i < SLIPSTREAM_HELICES; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SLIPSTREAM_SEGMENTS * 3), 3));
      const line = new THREE.Line(geo, this.slipstreamMat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      this.slipstreamLines.push(line);
      this.slipstreamGroup.add(line);
    }
    this.root.add(this.slipstreamGroup);

    // --- 5. Counter-Rotating Wingtip Vortices ---
    this.vortexGroup = new THREE.Group();
    this.vortexMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    for (let i = 0; i < VORTEX_RIBBONS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(VORTEX_SEGMENTS * 3), 3));
      const line = new THREE.Line(geo, this.vortexMat);
      line.frustumCulled = false;
      line.renderOrder = 4;
      this.vortexLines.push(line);
      this.vortexGroup.add(line);
    }
    this.root.add(this.vortexGroup);

    // --- 6. Turbulence Eddy Ribbons ---
    this.turbGroup = new THREE.Group();
    this.turbMat = new THREE.LineBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < TURB_RIBBONS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TURB_SEGMENTS * 3), 3));
      const line = new THREE.Line(geo, this.turbMat);
      line.frustumCulled = false;
      this.turbLines.push(line);
      this.turbGroup.add(line);
    }
    this.root.add(this.turbGroup);

    // --- 7. Live Wing Surface Pressure (Cp) Contour Overlay ---
    this.pressureGroup = new THREE.Group();
    this.pressureMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (const side of [-1, 1] as const) {
      const gridS = 18;
      const gridU = 10;
      const geo = new THREE.BufferGeometry();
      const verts = (gridS + 1) * (gridU + 1);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      const indices: number[] = [];
      for (let is = 0; is < gridS; is++) {
        for (let iu = 0; iu < gridU; iu++) {
          const a = is * (gridU + 1) + iu;
          const b = a + 1;
          const c = (is + 1) * (gridU + 1) + iu;
          const d = c + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, this.pressureMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      this.pressureMeshes.push({ mesh, side, gridU, gridS });
      this.pressureGroup.add(mesh);
    }
    this.root.add(this.pressureGroup);
  }

  private respawnParticle(
    idx: number,
    isolateProp: boolean,
    isolateVortices: boolean,
    lifetimeSec: number,
    windDirRad: number
  ): void {
    if (isolateProp) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * AIRFLOW_GEOM.propRadius * 1.05;
      this.particleX[idx] = Math.cos(a) * r;
      this.particleY[idx] = AIRFLOW_GEOM.propY + Math.sin(a) * r;
      this.particleZ[idx] = AIRFLOW_GEOM.propZ - 0.6 + Math.random() * 0.7;
    } else if (isolateVortices) {
      const side = idx % 2 === 0 ? 1 : -1;
      const a = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.55;
      this.particleX[idx] = side * AIRFLOW_GEOM.wingHalfSpan + Math.cos(a) * r;
      this.particleY[idx] = 2.22 + Math.sin(a) * r;
      this.particleZ[idx] = AIRFLOW_GEOM.wingZ - 0.35 + Math.random() * 0.85;
    } else {
      // Orient upwind spawn volume along true wind direction (flow vector: (-sin, +cos))
      const cosW = Math.cos(windDirRad);
      const sinW = Math.sin(windDirRad);
      const crossWeight = Math.abs(sinW);
      const upwindShift = crossWeight * 2.2;
      const focused = idx % 3 !== 0;
      const localX = focused
        ? (Math.random() - 0.5) * (11.8 - crossWeight * 1.4)
        : (Math.random() - 0.5) * 14.0;
      const localZ =
        (focused ? -6.0 + Math.random() * 3.8 : -6.7 + Math.random() * 7.5) - upwindShift;
      this.particleX[idx] = localX * cosW - localZ * sinW;
      this.particleY[idx] = focused ? 0.95 + Math.random() * 1.95 : 0.40 + Math.random() * 3.6;
      this.particleZ[idx] = 0.2 + localX * sinW + localZ * cosW;
    }
    this.particleAge[idx] = 0;
    this.particleMaxAge[idx] = lifetimeSec * (0.55 + Math.random() * 0.75);
  }

  public setQuality(quality: GraphicsQuality, densityScale: number): void {
    const baseCap = quality === 'low' ? 1100 : quality === 'medium' ? 2400 : 3600;
    this.activeParticleCount = Math.max(
      300,
      Math.min(MAX_STREAK_PARTICLES, Math.round(baseCap * densityScale))
    );
    this.streakGeo.setDrawRange(0, this.activeParticleCount * 2);
  }

  public update(state: AircraftState, dt: number): void {
    const af = state.airflow;
    this.root.visible = af.windTunnelEnabled;
    if (!af.windTunnelEnabled) return;

    const safeDt = Math.max(0.004, Math.min(0.04, dt));
    const t = state.simTimeSec;
    const vInfMs = Math.max(2.2, state.weather.effectiveWindKts * 0.514444);
    const windDeg = state.weather.windDirectionDeg;
    const windDirRad = (windDeg * Math.PI) / 180;
    const windChanged = Math.abs(windDeg - this.lastWindDeg) > 4;
    if (windChanged) {
      this.lastWindDeg = windDeg;
      this.fieldRefreshTimer = 1.0;
    }

    this.setQuality(state.settings.graphicsQuality, af.particleDensity);
    this.streamlineShaderMat.uniforms.uTime.value = t;
    this.streamlineShaderMat.uniforms.uFlowSpeed.value = vInfMs + state.engine.rpm * 0.004;

    // Layer visibility toggles
    this.streakLines.visible = af.layers.particles;
    this.streamlinesGroup.visible =
      af.layers.streamlines && !af.isolatePropFlow && !af.isolateWingtipVortices;
    this.vectorInst.visible = af.layers.velocityVectors;
    this.slipstreamGroup.visible = af.layers.propSlipstream && state.engine.rpm > 120;
    this.vortexGroup.visible = af.layers.wingtipVortices;
    this.turbGroup.visible = af.layers.turbulence && state.weather.turbulence > 0.04;
    this.pressureGroup.visible = af.layers.pressureOverlay && !af.isolatePropFlow;

    // 1. Advect 3D Motion-Aligned Airflow Streak Comets via RK2 + Exact Aircraft Surface Coupling
    if (this.streakLines.visible) {
      const sPos = this.streakPos;
      const sCol = this.streakCol;
      const streakScale = 0.022 * af.particleSize;
      const advectDt = safeDt * 0.44;

      for (let i = 0; i < this.activeParticleCount; i++) {
        this.particleAge[i] += safeDt;
        let x = this.particleX[i];
        let y = this.particleY[i];
        let z = this.particleZ[i];

        if (
          windChanged ||
          this.particleAge[i] > this.particleMaxAge[i] ||
          Math.abs(x) > 11.2 ||
          z > 9.6 ||
          z < -9.6 ||
          y < 0.08 ||
          y > 6.2
        ) {
          this.respawnParticle(
            i,
            af.isolatePropFlow,
            af.isolateWingtipVortices,
            af.particleLifetimeSec,
            windDirRad
          );
          if (windChanged) {
            this.particleAge[i] = Math.random() * this.particleMaxAge[i];
          }
          x = this.particleX[i];
          y = this.particleY[i];
          z = this.particleZ[i];
        }

        // RK2 midpoint advection for accurate curved paths over the wing & fuselage
        sampleAirflowVelocity(x, y, z, state, t, _vel);
        sampleAirflowVelocity(
          x + _vel.x * advectDt * 0.5,
          Math.max(0.12, y + _vel.y * advectDt * 0.5),
          z + _vel.z * advectDt * 0.5,
          state,
          t,
          _velMid
        );

        _posTmp.x = x + _velMid.x * advectDt;
        _posTmp.y = Math.max(0.12, y + _velMid.y * advectDt);
        _posTmp.z = z + _velMid.z * advectDt;
        projectOutsideAircraftSurface(_posTmp, state, 0.045);

        this.particleX[i] = _posTmp.x;
        this.particleY[i] = _posTmp.y;
        this.particleZ[i] = _posTmp.z;

        const speed = Math.sqrt(
          _velMid.x * _velMid.x + _velMid.y * _velMid.y + _velMid.z * _velMid.z
        );
        const len = Math.max(0.12, Math.min(0.62, speed * streakScale));
        const invSpd = 1 / (speed + 0.001);

        const i6 = i * 6;
        // Tail vertex (dimmer trail)
        sPos[i6] = _posTmp.x - _velMid.x * invSpd * len;
        sPos[i6 + 1] = Math.max(0.10, _posTmp.y - _velMid.y * invSpd * len);
        sPos[i6 + 2] = _posTmp.z - _velMid.z * invSpd * len;
        // Head vertex (bright velocity-coded tip)
        sPos[i6 + 3] = _posTmp.x;
        sPos[i6 + 4] = _posTmp.y;
        sPos[i6 + 5] = _posTmp.z;

        velocityToAeroColor(speed, vInfMs, _col);
        const lifeNorm = this.particleAge[i] / this.particleMaxAge[i];
        const fade = Math.sin(Math.min(1, lifeNorm) * Math.PI);
        sCol[i6] = _col.r * 0.22 * fade;
        sCol[i6 + 1] = _col.g * 0.22 * fade;
        sCol[i6 + 2] = _col.b * 0.28 * fade;
        sCol[i6 + 3] = _col.r * fade;
        sCol[i6 + 4] = _col.g * fade;
        sCol[i6 + 5] = _col.b * fade;
      }
      (this.streakGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.streakGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // Refresh RK4 streamlines, Cp wing surface contour, vectors, helices & vortices at ~16 Hz
    this.fieldRefreshTimer += safeDt;
    if (this.fieldRefreshTimer < 0.06) return;
    this.fieldRefreshTimer = 0;

    // 2. Real-Time RK4 Streamlines hugging the C172S airframe (dynamically rotated to wind direction)
    if (this.streamlinesGroup.visible) {
      const cosW = Math.cos(windDirRad);
      const sinW = Math.sin(windDirRad);
      const crossWeight = Math.abs(sinW);
      const upwindShift = crossWeight * 2.4;
      const stepLen = 0.21 + crossWeight * 0.055;
      const pivotZ = 0.2;
      this.streamlineShaderMat.uniforms.uMaxArc.value = STREAMLINE_STEPS * stepLen;

      for (let s = 0; s < STREAMLINE_COUNT; s++) {
        const [baseX, sy, baseZ] = STREAMLINE_SEEDS[s];
        const localX = baseX * (1 - crossWeight * 0.14);
        const localZ = baseZ - pivotZ - upwindShift;
        const sx = localX * cosW - localZ * sinW;
        const sz = pivotZ + localX * sinW + localZ * cosW;
        integrateStreamlineRK4(sx, sy, sz, STREAMLINE_STEPS, stepLen, state, t, _streamSamples);

        const line = this.streamlineLines[s];
        const posAttr = line.geometry.attributes.position as THREE.BufferAttribute;
        const colAttr = line.geometry.attributes.color as THREE.BufferAttribute;
        const arcAttr = line.geometry.attributes.aArc as THREE.BufferAttribute;
        const pArr = posAttr.array as Float32Array;
        const cArr = colAttr.array as Float32Array;
        const aArr = arcAttr.array as Float32Array;

        let arcDist = 0;
        for (let k = 0; k < STREAMLINE_STEPS; k++) {
          const smp = _streamSamples[k];
          const k3 = k * 3;
          if (k > 0) {
            const prev = _streamSamples[k - 1];
            arcDist += Math.hypot(smp.x - prev.x, smp.y - prev.y, smp.z - prev.z);
          }
          pArr[k3] = smp.x;
          pArr[k3 + 1] = smp.y;
          pArr[k3 + 2] = smp.z;
          aArr[k] = arcDist;

          velocityToAeroColor(smp.speedMs, vInfMs, _col);
          cArr[k3] = _col.r;
          cArr[k3 + 1] = _col.g;
          cArr[k3 + 2] = _col.b;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        arcAttr.needsUpdate = true;
      }
    }

    // 3. Instanced Velocity Vector Arrows
    if (this.vectorInst.visible) {
      for (let i = 0; i < this.vectorCoords.length; i++) {
        const [vx, vy, vz] = this.vectorCoords[i];
        sampleAirflowVelocity(vx, vy, vz, state, t, _vel);
        const mag = Math.sqrt(_vel.x * _vel.x + _vel.y * _vel.y + _vel.z * _vel.z);
        if (mag < 0.15) {
          _dummy.scale.set(0.001, 0.001, 0.001);
        } else {
          _dir.set(_vel.x / mag, _vel.y / mag, _vel.z / mag);
          _quat.setFromUnitVectors(_up, _dir);
          _dummy.position.set(vx, vy, vz);
          _dummy.quaternion.copy(_quat);
          const lenScale = Math.max(0.45, Math.min(2.4, mag / 9.0));
          _dummy.scale.set(0.85, lenScale, 0.85);
        }
        _dummy.updateMatrix();
        this.vectorInst.setMatrixAt(i, _dummy.matrix);
        this.vectorInst.setColorAt(i, velocityToAeroColor(mag, vInfMs, _col));
      }
      this.vectorInst.instanceMatrix.needsUpdate = true;
      if (this.vectorInst.instanceColor) {
        this.vectorInst.instanceColor.needsUpdate = true;
      }
    }

    // 4. Surface-Coupled Helical Propeller Slipstream Ribbons (hugging outside cowling/cabin)
    if (this.slipstreamGroup.visible) {
      const rpmNorm = Math.min(1.1, state.engine.rpm / 2400);
      const phase = state.engine.crankAngleRad * 0.45;
      for (let h = 0; h < SLIPSTREAM_HELICES; h++) {
        const line = this.slipstreamLines[h];
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const baseA = (h / SLIPSTREAM_HELICES) * Math.PI * 2 + phase;
        for (let k = 0; k < SLIPSTREAM_SEGMENTS; k++) {
          const frac = k / (SLIPSTREAM_SEGMENTS - 1);
          const z = AIRFLOW_GEOM.propZ + frac * 7.8;
          const baseR = 0.48 + (h % 2) * 0.36 + frac * 0.24;
          const theta = baseA - frac * (6.2 + rpmNorm * 8.5);
          _posTmp.x = Math.cos(theta) * baseR;
          _posTmp.y = AIRFLOW_GEOM.propY + Math.sin(theta) * baseR;
          _posTmp.z = z;
          projectOutsideAircraftSurface(_posTmp, state, 0.08);
          arr[k * 3] = _posTmp.x;
          arr[k * 3 + 1] = _posTmp.y;
          arr[k * 3 + 2] = _posTmp.z;
        }
        attr.needsUpdate = true;
      }
    }

    // 5. Downwash-Coupled Counter-Rotating Wingtip Vortices
    if (this.vortexGroup.visible) {
      const speedFactor = Math.max(
        0.45,
        (state.weather.effectiveWindKts + state.engine.rpm * 0.008) / 18
      );
      const flapDropRate = 0.045 + (state.inspection.flapsDeg / 30) * 0.045;
      for (let v = 0; v < VORTEX_RIBBONS; v++) {
        const side = v < VORTEX_RIBBONS / 2 ? -1 : 1;
        const localIdx = v % (VORTEX_RIBBONS / 2);
        const phaseOffset = (localIdx / (VORTEX_RIBBONS / 2)) * Math.PI * 2;
        const line = this.vortexLines[v];
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let k = 0; k < VORTEX_SEGMENTS; k++) {
          const frac = k / (VORTEX_SEGMENTS - 1);
          const dz = frac * 7.6;
          const radius = 0.055 + frac * (0.22 + (state.inspection.flapsDeg / 30) * 0.08);
          const theta = phaseOffset + side * (frac * 18.0 - t * 5.2 * speedFactor);
          arr[k * 3] = side * AIRFLOW_GEOM.wingHalfSpan + Math.cos(theta) * radius;
          arr[k * 3 + 1] = 2.21 - dz * flapDropRate + Math.sin(theta) * radius;
          arr[k * 3 + 2] = AIRFLOW_GEOM.wingLeZ + 0.92 + dz;
        }
        attr.needsUpdate = true;
      }
    }

    // 6. Turbulence Eddy Ribbons (oriented with wind direction)
    if (this.turbGroup.visible) {
      const amp = state.weather.turbulence * 0.75;
      const cosW = Math.cos(windDirRad);
      const sinW = Math.sin(windDirRad);
      for (let i = 0; i < TURB_RIBBONS; i++) {
        const line = this.turbLines[i];
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const cx = -4.5 + i * 1.0;
        const cy = 1.6 + (i % 3) * 0.65;
        for (let k = 0; k < TURB_SEGMENTS; k++) {
          const frac = k / (TURB_SEGMENTS - 1);
          const localZ = -3.8 + frac * 9.2;
          const localX = cx + Math.sin(localZ * 1.4 + t * 3.8 + i) * amp;
          arr[k * 3] = localX * cosW - localZ * sinW;
          arr[k * 3 + 1] = Math.max(0.3, cy + Math.cos(localZ * 1.7 - t * 3.1 + i * 0.7) * amp);
          arr[k * 3 + 2] = 0.2 + localX * sinW + localZ * cosW;
        }
        attr.needsUpdate = true;
      }
    }

    // 7. Live Wing Surface Pressure Coefficient (Cp) Contour Skin
    if (this.pressureGroup.visible) {
      for (const entry of this.pressureMeshes) {
        const { mesh, side, gridS, gridU } = entry;
        const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
        const colAttr = mesh.geometry.attributes.color as THREE.BufferAttribute;
        const pArr = posAttr.array as Float32Array;
        const cArr = colAttr.array as Float32Array;

        let idx = 0;
        for (let is = 0; is <= gridS; is++) {
          const spanFrac = is / gridS;
          const absX = 0.62 + spanFrac * (5.36 - 0.62);
          const x = side * absX;
          const sec = getWingSectionAtSpan(
            absX,
            side,
            state.inspection.flapsDeg,
            state.inspection.controlTestAileron
          );

          for (let iu = 0; iu <= gridU; iu++) {
            const u = iu / gridU;
            const z = sec.leZ + u * sec.chord;
            const yc =
              u < 0.4
                ? (0.02 / 0.16) * (0.8 * u - u * u) * sec.chord
                : (0.02 / 0.36) * (0.2 + 0.8 * u - u * u) * sec.chord;
            const yt =
              5 *
              0.12 *
              sec.chord *
              (0.2969 * Math.sqrt(u + 1e-4) -
                0.126 * u -
                0.3516 * u * u +
                0.2843 * u * u * u -
                0.1015 * u * u * u * u);
            const teFrac = Math.max(0, (u - 0.72) / 0.28);
            const yUpper = sec.yCenter + yc + yt - teFrac * sec.teDrop + 0.022;

            pArr[idx * 3] = x;
            pArr[idx * 3 + 1] = yUpper;
            pArr[idx * 3 + 2] = z;

            // Sample real-time Bernoulli Cp directly above the airfoil skin
            const cp = evaluateLocalCp(x, yUpper + 0.04, z, state, t);
            cpToColor(cp, _col);
            cArr[idx * 3] = _col.r;
            cArr[idx * 3 + 1] = _col.g;
            cArr[idx * 3 + 2] = _col.b;
            idx++;
          }
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.streakGeo.dispose();
    this.streakMat.dispose();
    this.streamlineLines.forEach((l) => l.geometry.dispose());
    this.streamlineShaderMat.dispose();
    this.vectorGeo.dispose();
    this.vectorMat.dispose();
    this.slipstreamLines.forEach((l) => l.geometry.dispose());
    this.slipstreamMat.dispose();
    this.vortexLines.forEach((l) => l.geometry.dispose());
    this.vortexMat.dispose();
    this.turbLines.forEach((l) => l.geometry.dispose());
    this.turbMat.dispose();
    this.pressureMeshes.forEach((p) => p.mesh.geometry.dispose());
    this.pressureMat.dispose();
  }
}
