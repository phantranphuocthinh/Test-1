import * as THREE from 'three';
import { Lensflare, LensflareElement } from 'three/addons/objects/Lensflare.js';

/**
 * Normalized direction toward the low setting sun outside the open hangar doorway (-Z).
 * Shared strictly between the golden sunset sky dome, multi-element optical lens flare,
 * full-screen anamorphic streak, shadow-casting sun DirectionalLight, and 3D ray-marched
 * volumetric hangar light-scattering haze.
 */
export const SUN_DIRECTION = new THREE.Vector3(-0.18, 0.118, -0.976).normalize();

export interface SunsetEnvironmentHandle {
  group: THREE.Group;
  sunDirection: THREE.Vector3;
  update: (
    timeSec: number,
    dt: number,
    camera: THREE.Camera,
    occluders: THREE.Object3D[]
  ) => void;
  dispose: () => void;
}

const _sunWorldPos = new THREE.Vector3();
const _sunNdc = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();

/**
 * Generates high-resolution procedural camera optics textures (zero external 404 assets):
 *  - mainStar: radiant overexposed golden starburst + 12-blade lens diffraction spikes
 *  - irisRing: authentic cinema lens chromatic anti-reflective halo ring
 *  - polyGhost: 7-blade aperture bokeh diaphragm reflection with rim caustics
 */
function createFlareTextures(): {
  mainStar: THREE.CanvasTexture;
  irisRing: THREE.CanvasTexture;
  polyGhost: THREE.CanvasTexture;
} {
  // 1. Radiant golden-yellow starburst + 12-spike optical aperture diffraction
  const c1 = document.createElement('canvas');
  c1.width = 512;
  c1.height = 512;
  const ctx1 = c1.getContext('2d')!;
  const grad1 = ctx1.createRadialGradient(256, 256, 4, 256, 256, 252);
  grad1.addColorStop(0.0, 'rgba(255, 253, 240, 1.0)');
  grad1.addColorStop(0.1, 'rgba(255, 242, 188, 0.88)');
  grad1.addColorStop(0.24, 'rgba(255, 204, 102, 0.48)');
  grad1.addColorStop(0.5, 'rgba(255, 148, 48, 0.14)');
  grad1.addColorStop(0.78, 'rgba(235, 96, 24, 0.03)');
  grad1.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx1.fillStyle = grad1;
  ctx1.fillRect(0, 0, 512, 512);

  // 12-point subtle photographic diaphragm diffraction needles
  ctx1.save();
  ctx1.translate(256, 256);
  for (let i = 0; i < 12; i++) {
    ctx1.rotate(Math.PI / 6);
    const len = i % 2 === 0 ? 242 : 168;
    const width = i % 2 === 0 ? 3.2 : 1.8;
    const ray = ctx1.createLinearGradient(0, 0, len, 0);
    ray.addColorStop(0.0, 'rgba(255, 252, 232, 0.72)');
    ray.addColorStop(0.25, 'rgba(255, 224, 138, 0.34)');
    ray.addColorStop(0.65, 'rgba(255, 162, 62, 0.08)');
    ray.addColorStop(1.0, 'rgba(255, 120, 30, 0.0)');
    ctx1.fillStyle = ray;
    ctx1.fillRect(0, -width * 0.5, len, width);
  }
  ctx1.restore();
  const mainStar = new THREE.CanvasTexture(c1);
  mainStar.colorSpace = THREE.SRGBColorSpace;

  // 2. Realistic Chromatic Optical Coating Iris Ring (cyan -> gold -> warm orange dispersion)
  const c2 = document.createElement('canvas');
  c2.width = 256;
  c2.height = 256;
  const ctx2 = c2.getContext('2d')!;
  const ringGrad = ctx2.createRadialGradient(128, 128, 62, 128, 128, 124);
  ringGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
  ringGrad.addColorStop(0.32, 'rgba(120, 210, 255, 0.04)');
  ringGrad.addColorStop(0.56, 'rgba(140, 228, 255, 0.22)');
  ringGrad.addColorStop(0.72, 'rgba(255, 230, 130, 0.36)');
  ringGrad.addColorStop(0.86, 'rgba(255, 148, 56, 0.28)');
  ringGrad.addColorStop(0.95, 'rgba(255, 92, 32, 0.08)');
  ringGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx2.fillStyle = ringGrad;
  ctx2.fillRect(0, 0, 256, 256);
  const irisRing = new THREE.CanvasTexture(c2);
  irisRing.colorSpace = THREE.SRGBColorSpace;

  // 3. 7-Blade Cinema Diaphragm Aperture Ghost with Caustic Rim
  const c3 = document.createElement('canvas');
  c3.width = 256;
  c3.height = 256;
  const ctx3 = c3.getContext('2d')!;
  ctx3.save();
  ctx3.translate(128, 128);
  ctx3.beginPath();
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = (i * Math.PI * 2) / blades + 0.18;
    const r = 104;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx3.moveTo(x, y);
    else ctx3.lineTo(x, y);
  }
  ctx3.closePath();
  const polyGrad = ctx3.createRadialGradient(0, 0, 12, 0, 0, 108);
  polyGrad.addColorStop(0.0, 'rgba(255, 232, 170, 0.08)');
  polyGrad.addColorStop(0.72, 'rgba(255, 206, 118, 0.16)');
  polyGrad.addColorStop(0.91, 'rgba(255, 236, 172, 0.42)');
  polyGrad.addColorStop(0.97, 'rgba(255, 165, 72, 0.26)');
  polyGrad.addColorStop(1.0, 'rgba(255, 120, 40, 0.0)');
  ctx3.fillStyle = polyGrad;
  ctx3.fill();
  ctx3.restore();
  const polyGhost = new THREE.CanvasTexture(c3);
  polyGhost.colorSpace = THREE.SRGBColorSpace;

  return { mainStar, irisRing, polyGhost };
}

/**
 * Builds:
 * 1. Cloud-Free Golden Hour Sunset Sky Dome transitioning smoothly from radiant light-yellow
 *    at the horizon -> vivid golden yellow -> warm tangerine-orange -> deep amber zenith,
 *    with a naturally overexposed incandescent solar core and lush Mie atmospheric aureole.
 * 2. Cinema Multi-Element Optical Lens Flare + Full-Screen Horizontal Anamorphic Glare,
 *    Overexposed Wrap-Around Solar Bloom, and Chromatic Optical Axis Ghosts (raycast-occluded).
 * 3. True 3D Ray-Marched Volumetric Hangar Light-Scattering Haze (ZERO flat billboard planes!)
 *    computing real doorway aperture sunbeams, aircraft wing/fuselage shadow shafts, 3D drifting
 *    dust density, and Henyey-Greenstein forward scattering across the hangar volume.
 */
export function buildSunsetEnvironment(isSoftwareGl: boolean): SunsetEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'Golden_Sunset_Atmosphere';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // =========================================================================
  // 1. CLEAR CLOUD-FREE GOLDEN YELLOW -> ORANGE SUNSET SKY DOME (OVEREXPOSED SOLAR AUREOLE)
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(340, 48, 32);
  geometries.push(skyGeo);

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: SUN_DIRECTION.clone() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.15, 1.0);
        float up = max(h, 0.0);

        // Luminous cloud-free golden sunset gradient: light-yellow -> yellow -> warm orange -> amber
        vec3 belowHorizon = vec3(0.16, 0.09, 0.04);
        vec3 lightYellow  = vec3(1.00, 0.94, 0.64); // Bright creamy light-yellow horizon
        vec3 warmYellow   = vec3(1.00, 0.74, 0.25); // Vivid golden yellow band
        vec3 richOrange   = vec3(0.92, 0.44, 0.13); // Glowing sunset tangerine-orange
        vec3 deepAmber    = vec3(0.56, 0.21, 0.07); // Deep burnt orange
        vec3 duskZenith   = vec3(0.24, 0.10, 0.06); // Warm dusk amber-sienna zenith

        vec3 sky = lightYellow;
        sky = mix(sky, warmYellow, smoothstep(0.00, 0.15, up));
        sky = mix(sky, richOrange, smoothstep(0.12, 0.36, up));
        sky = mix(sky, deepAmber,  smoothstep(0.32, 0.65, up));
        sky = mix(sky, duskZenith, smoothstep(0.60, 0.98, up));

        // Soft glowing light-yellow horizon atmospheric band
        float horizonGlow = exp(-abs(h) * 20.0);
        sky += vec3(0.30, 0.24, 0.10) * horizonGlow;

        // Physically inspired overexposed solar disc + atmospheric golden Mie bloom
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float mieWide     = pow(sunDot, 5.5)   * 0.30 * exp(-up * 2.0);
        float mieMid      = pow(sunDot, 28.0)  * 0.56;
        float overexpAura = pow(sunDot, 165.0) * 1.25;
        float solarCorona = pow(sunDot, 480.0) * 2.15;
        float sunDisc     = smoothstep(0.99912, 0.99970, sunDot);

        sky += vec3(1.05, 0.62, 0.16) * mieWide;
        sky += vec3(1.22, 0.88, 0.34) * mieMid;
        sky += vec3(1.55, 1.34, 0.82) * overexpAura;
        sky += vec3(2.15, 1.90, 1.30) * solarCorona;
        // Slightly overexposed incandescent solar core for photographic realism
        sky += vec3(5.2, 4.5, 3.0) * sunDisc;

        sky = mix(belowHorizon, sky, smoothstep(-0.04, 0.008, h));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  materials.push(skyMat);

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'Golden_Sunset_SkyDome';
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // =========================================================================
  // 2. BIGGER, REALISTIC MULTI-ELEMENT OPTICAL LENS FLARE & ANAMORPHIC GLOW
  // =========================================================================
  const flareTex = createFlareTextures();
  textures.push(flareTex.mainStar, flareTex.irisRing, flareTex.polyGhost);

  const sunAnchor = new THREE.Object3D();
  sunAnchor.name = 'Sun_Lensflare_Anchor';
  sunAnchor.position.copy(SUN_DIRECTION).multiplyScalar(255);
  group.add(sunAnchor);

  // Overexposed golden solar bloom aura sitting directly over the sun orb
  const bloomHaloMat = new THREE.SpriteMaterial({
    map: flareTex.mainStar,
    color: new THREE.Color(0xffe69c),
    transparent: true,
    opacity: isSoftwareGl ? 0.48 : 0.40,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  materials.push(bloomHaloMat);
  const bloomHaloSprite = new THREE.Sprite(bloomHaloMat);
  bloomHaloSprite.scale.set(40, 40, 1);
  sunAnchor.add(bloomHaloSprite);

  // Realistic multi-element cinema camera lens flare (bigger starburst, iris ring & diaphragm ghosts)
  const lensflare = new Lensflare();
  lensflare.addElement(
    new LensflareElement(
      flareTex.mainStar,
      isSoftwareGl ? 360 : 420,
      0.0,
      new THREE.Color(0xffeaad)
    )
  );
  lensflare.addElement(
    new LensflareElement(flareTex.irisRing, 260, 0.14, new THREE.Color(0xfff0c8))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.polyGhost, 138, 0.32, new THREE.Color(0xffcc6e))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.polyGhost, 76, 0.48, new THREE.Color(0xffe49e))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.irisRing, 185, 0.68, new THREE.Color(0xffb454))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.polyGhost, 195, 0.88, new THREE.Color(0xff9a3e))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.polyGhost, 118, 1.14, new THREE.Color(0x9bd8ff))
  );
  lensflare.addElement(
    new LensflareElement(flareTex.polyGhost, 68, 1.36, new THREE.Color(0xffbc68))
  );
  sunAnchor.add(lensflare);

  // Full-Viewport Screen-Space Overexposed Solar Bloom + Horizontal Anamorphic Streak + Optical Ghosts
  const anamorphicGeo = new THREE.PlaneGeometry(2, 2);
  geometries.push(anamorphicGeo);
  const anamorphicUniforms = {
    uSunNdc: { value: new THREE.Vector2(0.5, 0.5) },
    uIntensity: { value: 0.0 },
    uTime: { value: 0.0 },
    uAspect: { value: 16 / 9 },
  };
  const anamorphicMat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: anamorphicUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vNdc;
      void main() {
        vNdc = position.xy;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uSunNdc;
      uniform float uIntensity;
      uniform float uTime;
      uniform float uAspect;
      varying vec2 vNdc;

      void main() {
        if (uIntensity < 0.004) discard;

        vec2 delta = vNdc - uSunNdc;
        vec2 aspectDelta = vec2(delta.x * uAspect, delta.y);
        float distSun = length(aspectDelta);
        float ang = atan(aspectDelta.y, aspectDelta.x);

        // 1. Overexposed photographic solar bloom bleed (soft realistic wrap around sun)
        float coreOverexp = exp(-distSun * 11.5) * 0.60;
        float midOverexp  = exp(-distSun * 4.2) * 0.26;
        float veilGlare   = exp(-distSun * 1.8) * 0.11;
        vec3 solarBloom = vec3(1.35, 1.24, 0.88) * coreOverexp
                        + vec3(1.18, 0.84, 0.32) * midOverexp
                        + vec3(0.95, 0.52, 0.14) * veilGlare;

        // Fine 12-blade photographic starburst diffraction rays centered on sun
        float spikePattern = pow(max(0.0, cos(ang * 6.0)), 22.0);
        float subSpike     = pow(max(0.0, cos(ang * 6.0 + 0.5236)), 32.0) * 0.55;
        float spikes = (spikePattern + subSpike) * exp(-distSun * 2.8) * 0.45;
        solarBloom += vec3(1.20, 0.96, 0.58) * spikes;

        // 2. Full-screen razor-bright golden-yellow horizontal anamorphic sunlight streak (-1..+1)
        float dy = delta.y;
        float dx = delta.x;
        float shimmer = 0.94 + 0.06 * sin(vNdc.x * 26.0 + uTime * 2.0);

        float coreLineY = exp(-abs(dy) * 165.0);
        float coreLineX = 0.60 + 0.40 * exp(-abs(dx) * 0.55);
        vec3 razorCore  = vec3(1.32, 1.18, 0.82) * coreLineY * coreLineX * shimmer * 0.92;

        float midBandY  = exp(-abs(dy) * 34.0);
        float midBandX  = 0.42 + 0.58 * exp(-abs(dx) * 0.85);
        vec3 goldBand   = vec3(1.12, 0.76, 0.26) * midBandY * midBandX * 0.50;

        float wideWashY = exp(-abs(dy) * 10.5);
        float wideWashX = 0.24 + 0.76 * exp(-abs(dx) * 1.05);
        vec3 amberWash  = vec3(0.96, 0.48, 0.14) * wideWashY * wideWashX * 0.24;

        // 3. Realistic multi-element optical lens ghosts along the optical center axis
        vec3 opticalGhosts = vec3(0.0);

        // 3A. Large chromatic rainbow lens-coating halo ring on opposite side of optical center
        vec2 g1Pos = -uSunNdc * 0.42;
        float d1 = length(vec2((vNdc.x - g1Pos.x) * uAspect, vNdc.y - g1Pos.y));
        float r1R = exp(-pow((d1 - 0.34) * 28.0, 2.0));
        float r1G = exp(-pow((d1 - 0.325) * 28.0, 2.0));
        float r1B = exp(-pow((d1 - 0.31) * 28.0, 2.0));
        opticalGhosts += vec3(r1R * 0.24, r1G * 0.19, r1B * 0.13);

        // 3B. Warm golden-amber bokeh iris disc at +0.42x optical axis
        vec2 g2Pos = uSunNdc * 0.42;
        float d2 = length(vec2((vNdc.x - g2Pos.x) * uAspect, vNdc.y - g2Pos.y));
        float disc2 = smoothstep(0.15, 0.11, d2) * (0.35 + 0.65 * smoothstep(0.06, 0.13, d2));
        opticalGhosts += vec3(1.05, 0.72, 0.26) * disc2 * 0.20;

        // 3C. Soft coated-glass amber-cyan bokeh reflection at -0.82x optical axis
        vec2 g3Pos = -uSunNdc * 0.82;
        float d3 = length(vec2((vNdc.x - g3Pos.x) * uAspect, vNdc.y - g3Pos.y));
        float disc3 = smoothstep(0.22, 0.17, d3) * (0.28 + 0.72 * smoothstep(0.10, 0.19, d3));
        opticalGhosts += vec3(0.88, 0.68, 0.38) * disc3 * 0.16;

        // 3D. Crisp bright secondary lens caustic crescent at -1.12x optical axis
        vec2 g4Pos = -uSunNdc * 1.12;
        float d4 = length(vec2((vNdc.x - g4Pos.x) * uAspect, vNdc.y - g4Pos.y));
        float ring4 = exp(-pow((d4 - 0.11) * 34.0, 2.0));
        opticalGhosts += vec3(1.0, 0.78, 0.42) * ring4 * 0.24;

        // 3E. Subtle mirrored secondary anamorphic reflection line
        float dyGhost = vNdc.y + uSunNdc.y * 0.42;
        float ghostLine = exp(-abs(dyGhost) * 95.0) * (0.20 + 0.80 * exp(-abs(vNdc.x + uSunNdc.x * 0.52) * 1.4));
        opticalGhosts += vec3(1.0, 0.68, 0.26) * ghostLine * 0.15;

        vec3 color = (solarBloom + razorCore + goldBand + amberWash + opticalGhosts) * uIntensity;
        float alpha = clamp(max(color.r, max(color.g, color.b)), 0.0, 1.0);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
  materials.push(anamorphicMat);

  const anamorphicMesh = new THREE.Mesh(anamorphicGeo, anamorphicMat);
  anamorphicMesh.name = 'Anamorphic_Horizontal_Sun_Streak';
  anamorphicMesh.frustumCulled = false;
  anamorphicMesh.renderOrder = 999;
  group.add(anamorphicMesh);

  // =========================================================================
  // 3. TRUE 3D RAY-MARCHED VOLUMETRIC HANGAR LIGHT-SCATTERING HAZE
  //    (Replaces flat billboard planes — continuous 3D scattering with real
  //     doorway aperture shafts, C172S wing/fuselage volumetric shadows & dust!)
  // =========================================================================
  const volGeo = new THREE.BoxGeometry(27.6, 8.75, 31.2);
  geometries.push(volGeo);

  const volSteps = isSoftwareGl ? 16 : 26;
  const volumetricUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIRECTION.clone() },
    uSunColor: { value: new THREE.Color(0xffd274) },
    uScatterWarm: { value: new THREE.Color(0xff9238) },
    uDensity: { value: isSoftwareGl ? 0.042 : 0.032 },
  };

  const volumetricMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false, // Analytical aircraft & box-boundary ray clipping prevents bleed-through
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: volumetricUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uScatterWarm;
      uniform float uDensity;
      varying vec3 vWorldPos;

      // Fast interleaved gradient noise (eliminates all ray-march stepping bands)
      float ign(vec2 p) {
        return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
      }

      float hash3(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3D(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash3(i + vec3(0,0,0));
        float n100 = hash3(i + vec3(1,0,0));
        float n010 = hash3(i + vec3(0,1,0));
        float n110 = hash3(i + vec3(1,1,0));
        float n001 = hash3(i + vec3(0,0,1));
        float n101 = hash3(i + vec3(1,0,1));
        float n011 = hash3(i + vec3(0,1,1));
        float n111 = hash3(i + vec3(1,1,1));
        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        float nxy0 = mix(nx00, nx10, f.y);
        float nxy1 = mix(nx01, nx11, f.y);
        return mix(nxy0, nxy1, f.z);
      }

      // Ray-AABB intersection helper
      vec2 intersectBox(vec3 ro, vec3 invRd, vec3 bMin, vec3 bMax) {
        vec3 t0 = (bMin - ro) * invRd;
        vec3 t1 = (bMax - ro) * invRd;
        vec3 tMin = min(t0, t1);
        vec3 tMax = max(t0, t1);
        float tNear = max(max(tMin.x, tMin.y), tMin.z);
        float tFar  = min(min(tMax.x, tMax.y), tMax.z);
        return vec2(tNear, tFar);
      }

      // Evaluates whether a 3D world point inside the hangar is illuminated by the sun
      // through the open hangar doorway (z = -14.85, |x| < 7.4, y < 6.45) and not in
      // the C172S wing or fuselage shadow volume.
      float sunVisibilityAt(vec3 p) {
        float tDoor = (-14.85 - p.z) / uSunDir.z;
        if (tDoor < 0.0) return 0.0;
        vec3 hit = p + uSunDir * tDoor;

        // Smooth architectural doorway edges & overhead lintel shadow
        float inX = smoothstep(7.65, 7.05, abs(hit.x));
        float inY = smoothstep(6.55, 5.95, hit.y) * smoothstep(-0.15, 0.25, hit.y);
        float doorVis = inX * inY;
        if (doorVis < 0.01) return 0.0;

        // Analytical C172S High-Wing volumetric shadow shaft (y ≈ 2.15, |x| < 5.45, z in [-0.98, 0.56])
        float shadow = 1.0;
        float tWing = (2.15 - p.y) / uSunDir.y;
        if (tWing > 0.05 && tWing < tDoor) {
          vec3 pw = p + uSunDir * tWing;
          float wx = smoothstep(5.55, 5.15, abs(pw.x));
          float wz = smoothstep(-1.05, -0.82, pw.z) * smoothstep(0.66, 0.42, pw.z);
          shadow *= 1.0 - 0.78 * wx * wz;
        }

        // Analytical C172S Fuselage volumetric shadow shaft (cylinder along z in [-3.0, 3.8])
        float tFuse = (0.0 - p.x) / (abs(uSunDir.x) > 0.001 ? uSunDir.x : 0.001);
        // Closest approach of sun ray from p to fuselage centerline (0, 1.44, z)
        vec3 rel = p - vec3(0.0, 1.44, 0.15);
        float proj = max(0.0, -dot(rel.xy, uSunDir.xy) / max(0.0001, dot(uSunDir.xy, uSunDir.xy)));
        if (proj > 0.1 && proj < tDoor) {
          vec3 pf = p + uSunDir * proj;
          if (pf.z > -3.0 && pf.z < 3.6) {
            float dCyl = length((pf.xy - vec2(0.0, 1.44)) / vec2(0.62, 0.56));
            shadow *= 1.0 - 0.72 * smoothstep(1.18, 0.72, dCyl);
          }
        }

        return doorVis * shadow;
      }

      void main() {
        vec3 ro = cameraPosition;
        vec3 rd = normalize(vWorldPos - ro);
        vec3 invRd = 1.0 / (rd + sign(rd) * 1e-6);

        vec3 bMin = vec3(-13.8, 0.02, -14.6);
        vec3 bMax = vec3( 13.8, 8.75,  16.6);

        vec2 hitBox = intersectBox(ro, invRd, bMin, bMax);
        float tStart = max(0.0, hitBox.x);
        float tEnd   = hitBox.y;
        if (tEnd <= tStart + 0.05) discard;

        // Clip ray softly at the C172S solid hull so behind-plane haze never bleeds over the fuselage/wings
        vec2 hitWing = intersectBox(ro, invRd, vec3(-5.45, 2.02, -0.96), vec3(5.45, 2.26, 0.54));
        if (hitWing.y > hitWing.x && hitWing.x > 0.0) {
          tEnd = min(tEnd, hitWing.x);
        }
        vec2 hitFuse = intersectBox(ro, invRd, vec3(-0.56, 0.90, -2.95), vec3(0.56, 1.98, 2.40));
        if (hitFuse.y > hitFuse.x && hitFuse.x > 0.0) {
          tEnd = min(tEnd, hitFuse.x);
        }

        float marchDist = min(tEnd - tStart, 28.0);
        if (marchDist <= 0.08) discard;

        // Henyey-Greenstein forward scattering phase function (brightens smoothly looking toward sun)
        float cosTheta = dot(rd, uSunDir);
        float g = 0.56;
        float g2 = g * g;
        float phase = (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.15, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
        float phaseGain = 0.70 + clamp(phase * 2.2, 0.0, 2.6);

        const int STEPS = ${volSteps};
        float stepLen = marchDist / float(STEPS);
        float jitter = ign(gl_FragCoord.xy);

        vec3 accum = vec3(0.0);
        for (int i = 0; i < STEPS; i++) {
          float t = tStart + (float(i) + jitter) * stepLen;
          vec3 p = ro + rd * t;

          float vis = sunVisibilityAt(p);
          if (vis > 0.005) {
            // Soft 3D drifting atmospheric dust & warm air currents
            vec3 dustCoord = p * vec3(0.24, 0.32, 0.20) + vec3(uTime * 0.035, -uTime * 0.018, uTime * 0.028);
            float n1 = noise3D(dustCoord);
            float n2 = noise3D(dustCoord * 2.1 - vec3(0.0, uTime * 0.04, 0.0));
            float dust = 0.62 + 0.58 * (n1 * 0.65 + n2 * 0.35);

            // Stronger warm sunlit air near the open doorway, tapering gently deeper inside
            float depthAtten = smoothstep(15.5, -13.5, p.z);
            // Smooth boundary fade near hangar walls/floor/ceiling (zero hard box edges)
            float edgeFade = smoothstep(13.8, 11.4, abs(p.x))
                           * smoothstep(8.75, 7.2, p.y)
                           * smoothstep(0.0, 0.35, p.y)
                           * smoothstep(16.6, 13.5, p.z);

            float localDensity = vis * dust * (0.38 + 0.62 * depthAtten) * edgeFade;
            vec3 sampleCol = mix(uScatterWarm, uSunColor, 0.35 + 0.65 * depthAtten);
            accum += sampleCol * localDensity * stepLen;
          }
        }

        vec3 finalColor = accum * uDensity * phaseGain;
        float lum = max(finalColor.r, max(finalColor.g, finalColor.b));
        if (lum < 0.002) discard;
        gl_FragColor = vec4(finalColor, clamp(lum, 0.0, 0.72));
      }
    `,
  });
  materials.push(volumetricMat);

  const volumetricBox = new THREE.Mesh(volGeo, volumetricMat);
  volumetricBox.name = 'Volumetric_Hangar_Light_Scattering';
  volumetricBox.position.set(0, 4.38, 1.0);
  volumetricBox.frustumCulled = false;
  volumetricBox.renderOrder = 2;
  group.add(volumetricBox);

  // Architectural hangar doorway floor shadow overlay (warm deep umber-slate shadow contrast)
  const shadowMaskGeo = new THREE.PlaneGeometry(28.0, 31.0);
  geometries.push(shadowMaskGeo);
  const shadowMaskMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uStrength: { value: isSoftwareGl ? 0.50 : 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float xWorld = (vUv.x - 0.5) * 28.0;
        float zWorld = 16.5 - vUv.y * 31.0;
        float distIn = max(0.0, zWorld + 14.85);
        float rayShiftX = distIn * (0.18 / 0.976);
        float litLeft  = -7.4 + rayShiftX;
        float litRight =  7.4 + rayShiftX;
        float inBeamX = smoothstep(litLeft - 0.45, litLeft + 0.45, xWorld)
                      * (1.0 - smoothstep(litRight - 0.45, litRight + 0.45, xWorld));
        float inBeamZ = 1.0 - smoothstep(10.5, 14.5, zWorld);
        float shadowAmt = (1.0 - inBeamX * inBeamZ) * uStrength;
        gl_FragColor = vec4(0.07, 0.045, 0.03, shadowAmt);
      }
    `,
  });
  materials.push(shadowMaskMat);
  const floorShadowOverlay = new THREE.Mesh(shadowMaskGeo, shadowMaskMat);
  floorShadowOverlay.rotation.x = -Math.PI / 2;
  floorShadowOverlay.position.set(0, 0.024, 1.0);
  floorShadowOverlay.renderOrder = 1;
  group.add(floorShadowOverlay);

  let smoothFlareVis = 0;
  let lastOccludeMs = -1000;
  let cachedOcclusion = 1.0;

  return {
    group,
    sunDirection: SUN_DIRECTION.clone(),
    update: (timeSec, dt, camera, occluders) => {
      skyMat.uniforms.uTime.value = timeSec;
      volumetricUniforms.uTime.value = timeSec;
      anamorphicUniforms.uTime.value = timeSec;
      if (camera instanceof THREE.PerspectiveCamera) {
        anamorphicUniforms.uAspect.value = camera.aspect || 16 / 9;
      }

      // Detect when the camera is inside the enclosed C172S cockpit cabin so exterior hangar haze
      // and unoccluded lens-flare sprites never wash over the G1000 displays or instrument panel.
      const inCabin =
        Math.abs(camera.position.x) < 0.62 &&
        camera.position.y > 0.88 &&
        camera.position.y < 2.08 &&
        camera.position.z > -1.52 &&
        camera.position.z < 0.72;

      volumetricBox.visible = !inCabin;

      // Project sun into screen NDC to drive the overexposed solar bloom, horizontal streak & optical ghosts
      _sunWorldPos.copy(camera.position).addScaledVector(SUN_DIRECTION, 255);
      _sunNdc.copy(_sunWorldPos).project(camera);
      camera.getWorldDirection(_camForward);

      const lookAlignment = _camForward.dot(SUN_DIRECTION);
      const inFrame =
        !inCabin &&
        _sunNdc.z < 1.0 &&
        lookAlignment > 0.30 &&
        Math.abs(_sunNdc.x) < 1.24 &&
        Math.abs(_sunNdc.y) < 1.12;

      const edgeFadeX = 1.0 - THREE.MathUtils.smoothstep(Math.abs(_sunNdc.x), 0.82, 1.24);
      const edgeFadeY = 1.0 - THREE.MathUtils.smoothstep(Math.abs(_sunNdc.y), 0.76, 1.12);
      const lookBoost = THREE.MathUtils.smoothstep(lookAlignment, 0.32, 0.88);

      // Raycast occlusion check against hangar structure & aircraft (every ~45 ms)
      const nowMs = performance.now();
      if (inFrame && occluders.length > 0 && nowMs - lastOccludeMs > 45) {
        lastOccludeMs = nowMs;
        _rayDir.copy(SUN_DIRECTION);
        _raycaster.set(camera.position, _rayDir);
        _raycaster.near = 0.25;
        _raycaster.far = 160;
        const hits = _raycaster.intersectObjects(occluders, true);
        const blocked = hits.some((h) => {
          const m = (h.object as THREE.Mesh).material as THREE.Material | undefined;
          return !m || !m.transparent || m.opacity > 0.75;
        });
        cachedOcclusion = blocked ? 0.0 : 1.0;
      }

      lensflare.visible = !inCabin && cachedOcclusion > 0.5;
      bloomHaloSprite.visible = !inCabin;

      const targetIntensity = inFrame
        ? cachedOcclusion * edgeFadeX * edgeFadeY * (0.52 + 0.48 * lookBoost)
        : 0.0;

      if (isSoftwareGl || inCabin) {
        smoothFlareVis = targetIntensity;
      } else {
        const k = 1 - Math.exp(-11.0 * Math.max(0.001, dt));
        smoothFlareVis += (targetIntensity - smoothFlareVis) * k;
      }

      anamorphicUniforms.uSunNdc.value.set(_sunNdc.x, _sunNdc.y);
      anamorphicUniforms.uIntensity.value = smoothFlareVis;
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      lensflare.dispose();
    },
  };
}
