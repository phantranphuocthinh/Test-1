import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CameraPresetId, GraphicsQuality } from '../core/AircraftState';
import { SubsystemVisibilityKey } from '../core/c172sSpecs';
import { SimulationEngine } from '../core/SimulationEngine';
import { AirflowVisualizer } from './AirflowVisualizer';
import { AudioEngine } from './AudioEngine';
import { buildC172SAircraft, C172SAircraftHandle, InteractiveHitTarget } from './C172SBuilder';
import { CockpitG1000Textures } from './G1000CanvasRenderer';
import { buildHangarScene, HangarSceneHandle } from './HangarBuilder';
import { createProceduralTextures, ProceduralTextureSet } from './proceduralTextures';
import {
  buildSunsetEnvironment,
  SUN_DIRECTION,
  SunsetEnvironmentHandle,
} from './SunsetEnvironment';

export interface HoverInfo {
  label: string;
  hint: string;
  x: number;
  y: number;
}

// Cinematic framing: default exterior frames the full C172S left-of-center (clear of right pop-up bar)
// while looking diagonally through the open hangar doors into the anime sunset, sun flare, haze, and airfield.
const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  exterior: { pos: [7.8, 2.45, 7.2], target: [0.55, 1.55, -1.6], fov: 44 },
  cockpit: { pos: [-0.10, 1.52, -0.48], target: [-0.01, 1.44, -1.31], fov: 56 },
  engine: { pos: [1.55, 1.82, -3.5], target: [0, 1.38, -2.45], fov: 40 },
  xray: { pos: [6.8, 3.2, 6.2], target: [0.45, 1.5, -0.9], fov: 43 },
  airflow: { pos: [8.6, 3.25, 5.2], target: [0.3, 1.75, -0.35], fov: 44 },
  tail: { pos: [7.6, 2.55, -6.8], target: [-0.35, 1.42, 0.25], fov: 40 },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();

export function checkWebGL2Support(): {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererInfo: string;
} {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      return { supported: false, isSoftwareGl: true, rendererInfo: 'WebGL 2 Unavailable' };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? 'Unknown GPU');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl, rendererInfo: gpu };
  } catch {
    return { supported: false, isSoftwareGl: true, rendererInfo: 'Context Probe Failed' };
  }
}

/**
 * Orchestrates Three.js WebGL 2 renderer, Real-Time CubeCamera + PMREM Global Environment Reflections,
 * Multi-Bounce GI Lighting, Controlled-Exposure Sunset + Full-Screen Horizontal Anamorphic Flare,
 * Raw Concrete Hangar + Lively Airfield, Sculpted C172S, Surface-Coupled Airflow Visualizer,
 * damped OrbitControls, Layer-1 Raycasting, and software-WebGL afterDraw() pacing.
 */
export class LabSceneController {
  private readonly container: HTMLElement;
  private readonly sim: SimulationEngine;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly textures: ProceduralTextureSet;
  private readonly g1000Textures: CockpitG1000Textures;
  private readonly sunsetEnv: SunsetEnvironmentHandle;
  private readonly hangar: HangarSceneHandle;
  private readonly aircraft: C172SAircraftHandle;
  private readonly airflowViz: AirflowVisualizer;
  private readonly audio: AudioEngine;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly flareOccluders: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly isSoftwareGl: boolean;

  private activeCameraPreset: CameraPresetId = 'exterior';
  private transitioningCamera = false;
  private lastQuality: GraphicsQuality = 'medium';
  private lastResScale = 1.0;
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = performance.now();
  private fpsFrames = 0;
  private fpsAccumSec = 0;
  private lastHoverCheckMs = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private onHoverChange?: (hover: HoverInfo | null) => void;
  private onContextLost?: () => void;
  private savedExteriorVis: Partial<Record<SubsystemVisibilityKey, boolean>> | null = null;

  constructor(
    container: HTMLElement,
    sim: SimulationEngine,
    isSoftwareGl: boolean,
    callbacks: {
      onHoverChange?: (hover: HoverInfo | null) => void;
      onContextLost?: () => void;
    }
  ) {
    this.container = container;
    this.sim = sim;
    this.isSoftwareGl = isSoftwareGl;
    this.onHoverChange = callbacks.onHoverChange;
    this.onContextLost = callbacks.onContextLost;

    this.sim.state.settings.rendererStats.isSoftwareGl = isSoftwareGl;

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;

    // 1. WebGL 2 Renderer with Balanced ACES Filmic Tone Mapping (lowered exposure prevents sun blowout)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.renderer.setSize(width, height);
    this.applyQualitySettings(
      sim.state.settings.graphicsQuality,
      sim.state.settings.resolutionScale
    );

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Warm Golden-Orange Atmospheric Horizon Fog
    this.scene = new THREE.Scene();
    this.scene.background = null; // Cloud-free golden sunset sky dome renders full 360° background
    this.scene.fog = new THREE.FogExp2(0x6b3a18, 0.0038);

    // 3. Camera (far=650 to frame sky dome & horizon mountain ridge cleanly) & OrbitControls
    const startPreset = CAMERA_PRESETS.exterior;
    this.camera = new THREE.PerspectiveCamera(startPreset.fov, width / height, 0.08, 650);
    this.camera.position.set(...startPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.target.set(...startPreset.target);
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 38;
    this.controls.maxPolarAngle = Math.PI * 0.494;
    this.controls.addEventListener('start', () => {
      this.transitioningCamera = false;
    });

    // 4. Physically Based Multi-Bounce Golden-Hour Global Lighting Rig
    // 4A. Golden-Yellow Sky-to-Concrete Hemisphere GI
    const hemiGI = new THREE.HemisphereLight(0xffd482, 0x3b2a1c, 0.96);
    this.scene.add(hemiGI);

    // 4B. Primary Directional Golden-Yellow Sunset Key (aligned strictly with SUN_DIRECTION)
    this.keyLight = new THREE.DirectionalLight(0xffd078, 2.95);
    this.keyLight.position.copy(SUN_DIRECTION).multiplyScalar(42);
    this.keyLight.castShadow = !isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 92;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // 4C. Sunlit Concrete Floor-to-Fuselage Warm Up-Bounce GI (illuminates under-wing & belly naturally)
    const floorBounceGI = new THREE.DirectionalLight(0xffbf6b, 0.52);
    floorBounceGI.position.set(2.5, -6.5, -8.0);
    this.scene.add(floorBounceGI);

    // 4D. Open Hangar Doorway Golden-Orange Scatter Bounce
    const doorwayBounce = new THREE.DirectionalLight(0xffa94d, 0.62);
    doorwayBounce.position.set(9.0, 5.0, 8.0);
    this.scene.add(doorwayBounce);

    // 4E. Warm Sunset Shadow-Side Rim Separation
    const sunsetRim = new THREE.DirectionalLight(0xff8e42, 0.56);
    sunsetRim.position.set(-10.5, 6.2, 6.5);
    this.scene.add(sunsetRim);

    // 4F. Overhead Hangar Softbox Area Fill (hardware GPU) + Subtle Interior Cabin Dome Fill
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxA = new THREE.RectAreaLight(0xfff4e0, 1.55, 8.5, 2.2);
      softboxA.position.set(0, 8.1, -1.0);
      softboxA.lookAt(0, 1.4, 0);
      this.scene.add(softboxA);
    }

    // Warm, even overhead interior cabin dome fill so leather stitching, crinkle powdercoat panel,
    // knurled G1000 knobs, chrome toggles, and analog backup gauges reveal crisp PBR depth without hotspots
    const cabinDomeLight = new THREE.PointLight(0xfff0d6, 1.25, 3.8, 1.35);
    cabinDomeLight.position.set(0, 1.88, -0.62);
    this.scene.add(cabinDomeLight);

    // 5. Build Sunset Sky / Anamorphic Flare / Haze, Hangar + Airfield + Concrete, C172S, Airflow & Audio
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);
    this.g1000Textures = new CockpitG1000Textures(maxAniso);
    this.audio = new AudioEngine();

    this.sunsetEnv = buildSunsetEnvironment(isSoftwareGl);
    this.scene.add(this.sunsetEnv.group);

    this.hangar = buildHangarScene(this.textures);
    this.scene.add(this.hangar.group);

    this.aircraft = buildC172SAircraft(
      this.sim,
      this.textures,
      this.g1000Textures,
      () => this.audio.playSwitchClick()
    );
    this.scene.add(this.aircraft.root);

    this.airflowViz = new AirflowVisualizer(this.textures);
    this.scene.add(this.airflowViz.root);

    this.flareOccluders = [this.hangar.group, this.aircraft.root];

    // 6. Scene-Accurate Global Reflection Probe (Live CubeCamera -> PMREM IBL)
    // Captures the real hangar structure, concrete floor, overhead LEDs, open doorway,
    // sunset sky, and airfield so every surface reflection matches the actual 3D environment.
    this.bakeSceneEnvironmentReflections();

    // 7. Realistic Overexposed HDR Sun Bloom Post-Processing on Hardware GPU
    if (!isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.50,
        0.72,
        0.90
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
    }

    this.raycaster.layers.set(1);

    this.g1000Textures.update(this.sim.state, 1, true);
    this.aircraft.update(this.sim.state, 0.016);
    this.hangar.update(
      this.sim.state.simTimeSec,
      this.sim.state.weather.windDirectionDeg,
      this.sim.state.weather.effectiveWindKts
    );

    if (!isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.lastFrameMs = performance.now();
    this.tick();
  }

  /**
   * Captures a 360-degree HDR-convolved environment probe from the hangar bay center
   * (with the aircraft and airflow hidden during capture) and converts it via PMREMGenerator
   * into a unified physically based IBL reflection map for concrete, paint, chrome, and glass.
   */
  private bakeSceneEnvironmentReflections(): void {
    const cubeSize = this.isSoftwareGl ? 128 : 256;
    const cubeRT = new THREE.WebGLCubeRenderTarget(cubeSize, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      type: THREE.HalfFloatType,
    });
    const cubeCamera = new THREE.CubeCamera(0.25, 420, cubeRT);
    cubeCamera.position.set(0, 2.25, 0.2);

    const prevAircraftVis = this.aircraft.root.visible;
    const prevAirflowVis = this.airflowViz.root.visible;
    this.aircraft.root.visible = false;
    this.airflowViz.root.visible = false;

    cubeCamera.update(this.renderer, this.scene);

    this.aircraft.root.visible = prevAircraftVis;
    this.airflowViz.root.visible = prevAirflowVis;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileCubemapShader();
    const envRT = pmrem.fromCubemap(cubeRT.texture);

    this.envRenderTarget?.dispose();
    this.envRenderTarget = envRT;
    this.scene.environment = envRT.texture;

    cubeRT.dispose();
    pmrem.dispose();
  }

  public applyQualitySettings(quality: GraphicsQuality, resScale: number): void {
    this.lastQuality = quality;
    this.lastResScale = resScale;
    const baseDpr = this.isSoftwareGl
      ? 1.0
      : quality === 'low'
        ? 1.0
        : quality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.5)
          : Math.min(window.devicePixelRatio, 2.0);
    const dpr = Math.max(0.5, baseDpr * resScale);
    this.renderer.setPixelRatio(dpr);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
    }

    if (!this.isSoftwareGl) {
      const enableShadows = quality !== 'low';
      this.renderer.shadowMap.enabled = enableShadows;
      if (this.keyLight) {
        this.keyLight.castShadow = enableShadows;
        const size = quality === 'high' ? 2048 : 1024;
        if (this.keyLight.shadow.mapSize.width !== size) {
          this.keyLight.shadow.mapSize.set(size, size);
          this.keyLight.shadow.map?.dispose();
          this.keyLight.shadow.map = null;
        }
      }
      if (this.bloomPass) {
        this.bloomPass.strength = quality === 'low' ? 0.28 : 0.50;
      }
    }
  }

  private disposeObjectResources(root: THREE.Object3D): void {
    const textureKeys = [
      'map',
      'normalMap',
      'roughnessMap',
      'metalnessMap',
      'aoMap',
      'emissiveMap',
      'bumpMap',
      'alphaMap',
      'envMap',
      'lightMap',
      'displacementMap',
      'specularMap',
      'clearcoatMap',
      'clearcoatNormalMap',
      'clearcoatRoughnessMap',
    ] as const;

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTex = new Set<THREE.Texture>();

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const matField = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
      if (!matField) return;
      const mats = Array.isArray(matField) ? matField : [matField];
      for (const mat of mats) {
        if (!mat || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const k of textureKeys) {
          const tex = rec[k];
          if (tex instanceof THREE.Texture && !disposedTex.has(tex)) {
            disposedTex.add(tex);
            tex.dispose();
          }
        }
        mat.dispose();
      }
    });
  }

  public async loadExternalGlbFile(file: File): Promise<string> {
    const loader = new GLTFLoader();
    const url = URL.createObjectURL(file);
    try {
      const gltf = await loader.loadAsync(url);
      this.clearExternalGlb();

      // Save current procedural exterior visibility and hide conflicting exterior meshes so the two airframes never Z-fight
      if (!this.savedExteriorVis) {
        const vis = this.sim.state.inspection.visibility;
        this.savedExteriorVis = {
          fuselage: vis.fuselage,
          wings: vis.wings,
          cowling: vis.cowling,
          landingGear: vis.landingGear,
        };
      }
      this.sim.updateInspection(
        {},
        {
          fuselage: false,
          wings: false,
          cowling: false,
          landingGear: false,
        }
      );

      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxSpan = Math.max(size.x, size.z, 0.001);
      const scale = 11.0 / maxSpan;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      this.aircraft.externalModelSlot.add(model);
      this.sim.updateSettings({ externalModelName: file.name });
      return file.name;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearExternalGlb(): void {
    while (this.aircraft.externalModelSlot.children.length > 0) {
      const child = this.aircraft.externalModelSlot.children[0];
      this.disposeObjectResources(child);
      this.aircraft.externalModelSlot.remove(child);
    }
    if (this.savedExteriorVis) {
      this.sim.updateInspection({}, this.savedExteriorVis);
      this.savedExteriorVis = null;
    }
    this.sim.updateSettings({ externalModelName: null });
  }

  private renderFrame(): void {
    this.renderer.info.reset();
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    this.renderFrame();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private pickTarget(clientX: number, clientY: number): InteractiveHitTarget | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);

    const meshes = this.aircraft.interactables.map((t) => t.mesh);
    const hits = this.raycaster.intersectObjects(meshes, true);
    if (hits.length === 0) return null;

    const hitObj = hits[0].object;
    for (const target of this.aircraft.interactables) {
      let cur: THREE.Object3D | null = hitObj;
      while (cur) {
        if (cur === target.mesh) return target;
        cur = cur.parent;
      }
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;
    const target = this.pickTarget(e.clientX, e.clientY);
    if (target) {
      target.onClick();
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverCheckMs < 55) return;
    this.lastHoverCheckMs = now;

    const target = this.pickTarget(e.clientX, e.clientY);
    if (target) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.onHoverChange?.({
        label: target.label,
        hint: target.hint,
        x: e.clientX,
        y: e.clientY,
      });
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.onHoverChange?.(null);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const realDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    const dt = Math.min(0.05, realDt);
    this.lastFrameMs = now;

    this.sim.tick(dt);
    const state = this.sim.state;

    if (
      state.settings.graphicsQuality !== this.lastQuality ||
      state.settings.resolutionScale !== this.lastResScale
    ) {
      this.applyQualitySettings(
        state.settings.graphicsQuality,
        state.settings.resolutionScale
      );
    }

    if (state.cameraPreset !== this.activeCameraPreset) {
      this.activeCameraPreset = state.cameraPreset;
      this.transitioningCamera = true;
    }

    if (this.transitioningCamera) {
      const preset = CAMERA_PRESETS[this.activeCameraPreset];
      _targetPos.set(...preset.pos);
      _targetLook.set(...preset.target);
      const alpha = this.isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(_targetPos, alpha);
      this.controls.target.lerp(_targetLook, alpha);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, preset.fov, alpha);
      this.camera.updateProjectionMatrix();

      if (
        this.isSoftwareGl ||
        (this.camera.position.distanceToSquared(_targetPos) < 0.002 &&
          this.controls.target.distanceToSquared(_targetLook) < 0.002)
      ) {
        this.camera.position.copy(_targetPos);
        this.controls.target.copy(_targetLook);
        this.transitioningCamera = false;
      }
    }

    this.controls.update();
    this.camera.updateMatrixWorld();
    this.sunsetEnv.update(state.simTimeSec, dt, this.camera, this.flareOccluders);
    this.hangar.update(
      state.simTimeSec,
      state.weather.windDirectionDeg,
      state.weather.effectiveWindKts
    );
    this.aircraft.update(state, dt);
    this.g1000Textures.update(state, dt);
    this.airflowViz.update(state, dt);
    this.audio.update(state);

    this.renderFrame();

    this.fpsFrames++;
    this.fpsAccumSec += realDt;
    if (this.fpsAccumSec >= 0.5 || state.settings.rendererStats.drawCalls === 0) {
      state.settings.rendererStats.fps = Math.max(
        1,
        Math.round(this.fpsFrames / Math.max(0.016, this.fpsAccumSec))
      );
      state.settings.rendererStats.drawCalls = this.renderer.info.render.calls;
      state.settings.rendererStats.triangles = this.renderer.info.render.triangles;
      if (this.fpsAccumSec >= 0.5) {
        this.fpsFrames = 0;
        this.fpsAccumSec = 0;
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.composer?.dispose();
    this.controls.dispose();
    this.aircraft.dispose();
    this.airflowViz.dispose();
    this.hangar.dispose();
    this.sunsetEnv.dispose();
    this.g1000Textures.dispose();
    this.textures.dispose();
    this.envRenderTarget?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
