/**
 * The ocean (owner request: "a basic water simulation", waves washing against the raised tiles).
 * A finely divided plane moved by Gerstner waves (sharp crests, broad troughs) in the vertex shader, with swells that
 * roll in, build up and break on the beach. The fragment shader shades it from shallow turquoise near the island to
 * deep teal, with fine moving ripples, sun glints, sky reflection, light through the wave tops, dancing light in
 * the shallows, and foam: the breaking lips, white water, a lace of foam behind, and the run-up on the sand.
 */
import { THEME } from '../ui/theme';
import * as THREE from 'three';

export const MAX_HEXES = 128;

/**
 * Breakers (owner 2026-12-01: "higher-detail water and waves breaking on the shore"). Swells roll in towards the
 * island in sets; each is a saw-tooth (steep face toward the shore, long back), grows as it nears the beach, and
 * breaks into white water just off it. Shared by both shaders so the foam sits on the wave that made it.
 * x: where in the swell this point is (0 just behind the face, rising to the crest, then the long back).
 */
const breakers = /* glsl */ `
float swellX(vec2 p, float sd, float t) {
  // bend the swell lines so they don't trace the tiles' straight edges
  float wobble = sin(p.x * 1.3 + p.y * 1.1) * 0.35 + sin(p.x * 0.47 - p.y * 0.71 + t * 0.2) * 0.3 +
    sin(p.x * 2.9 - p.y * 2.3 + t * 0.5) * 0.14 + sin(p.y * 3.7 + p.x * 0.9 - t * 0.4) * 0.08;
  return fract(sd * 1.5 + t * 0.32 + wobble);
}
// height of the swell at x, before scaling
float swellShape(float x) { return smoothstep(0.0, 0.13, x) * pow(1.0 - x, 2.2); }
// how big the swells are at this distance from the beach: build up, then spent once broken
float swellSize(float sd) { return smoothstep(2.2, 0.55, sd) * smoothstep(-0.02, 0.3, sd); }
`;

export const vertex = /* glsl */ `
uniform float uTime;
uniform vec2 uCentres[${MAX_HEXES}];
uniform int uCount;
uniform float uShore;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;
varying float vWash;
varying float vSd;
varying float vOpen;
varying float vSwell;

float hexDistV(vec2 p) {
  vec2 q = abs(p);
  return max(q.x, q.x * 0.5 + q.y * 0.8660254) / 0.8660254;
}
${breakers}

// Gerstner waves: each moves the water round in a circle, so crests are sharp and troughs broad.
// frequency, amplitude, speed, phase
const int N = 7;
uniform vec4 uWaves[N];
uniform vec2 uDirs[N];
const float STEEP = 0.55;

void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 base = w.xz;

  // signed distance from the beach edge, in tile radii (negative = over the beach)
  float d = 99.0;
  for (int i = 0; i < ${MAX_HEXES}; i++) {
    if (i >= uCount) break;
    d = min(d, hexDistV(base - uCentres[i]));
  }
  float sd = d - uShore;
  float open = smoothstep(-0.1, 0.35, sd); // the open-sea waves calm down against the shore

  float h = 0.0;
  vec2 shift = vec2(0.0);
  vec3 nrm = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < N; i++) {
    vec2 dir = normalize(uDirs[i]);
    float f = uWaves[i].x;
    float a = uWaves[i].y * open;
    float q = STEEP / (f * max(uWaves[i].y, 1e-4) * float(N));
    float ph = dot(dir, base) * f + uTime * uWaves[i].z + uWaves[i].w;
    float c = cos(ph);
    float sn = sin(ph);
    h += a * sn;
    shift += q * a * dir * c;
    nrm.x -= dir.x * f * a * c;
    nrm.z -= dir.y * f * a * c;
    nrm.y -= q * f * a * sn;
  }

  // the breakers rolling in, and their run-up over the edge of the beach
  float x = swellX(base, sd, uTime);
  float size = swellSize(sd);
  float swell = 0.055 * size * swellShape(x);
  float reach = smoothstep(-0.12, 0.0, sd) * (1.0 - smoothstep(0.0, 0.5, sd));
  float surge = sin(uTime * 1.25 - sd * 7.0 + sin(base.x * 1.7 + base.y * 1.3) * 1.5);
  float wash = reach * (0.026 + 0.03 * surge);
  vOpen = h;
  vSwell = size * swellShape(x);
  h += swell + wash;
  // foam only where the wash runs up the sand (out on the water it drew thin lines parallel to the coast)
  vWash = smoothstep(-0.12, -0.02, sd) * (1.0 - smoothstep(0.0, 0.1, sd)) * smoothstep(-0.2, 1.0, surge);

  w.xz += shift;
  w.y += h;
  vHeight = h;
  vSd = sd;
  // the swell's slope tilts the normal toward the shore on its face
  vNormal = normalize(nrm);
  vWorld = vec3(base.x, w.y, base.y);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const fragment = /* glsl */ `
uniform float uTime;
uniform float uShore;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uFoam;
uniform vec3 uSun;
uniform vec3 uFar;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;
varying float vWash;
varying float vSd;
varying float vOpen;
varying float vSwell;
uniform vec2 uMid;
uniform float uFarStart;
${breakers}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.3 + noise(p * 4.1 - 3.7) * 0.15; }

void main() {
  float sd = vSd;
  float shoreDist = max(sd, 0.0);
  vec2 p = vWorld.xz;

  // fine ripples: two layers of moving noise bend the normal
  vec2 r1 = vec2(fbm(p * 5.0 + uTime * vec2(0.5, 0.2)), fbm(p * 5.0 + 3.3 - uTime * vec2(0.2, 0.45))) - 0.5;
  vec2 r2 = vec2(noise(p * 13.0 - uTime * 0.9), noise(p * 13.0 + 9.0 + uTime * 0.8)) - 0.5;
  vec3 n = normalize(vNormal + vec3(r1.x, 0.0, r1.y) * 0.22 + vec3(r2.x, 0.0, r2.y) * 0.1);
  vec3 view = normalize(cameraPosition - vWorld);

  vec3 water = mix(uShallow, uDeep, smoothstep(0.0, 2.4, shoreDist));
  float diffuse = max(dot(n, uSun), 0.0);
  float fres = pow(1.0 - max(dot(n, view), 0.0), 3.0);
  float spec = pow(max(dot(reflect(-uSun, n), view), 0.0), 120.0);
  vec3 col = water * (0.58 + 0.42 * diffuse) + uSky * fres * 0.45 + vec3(1.0, 0.95, 0.85) * spec * 1.1;
  // light through the thin tops of the waves
  col += uShallow * 0.45 * smoothstep(0.015, 0.06, vOpen) * (1.0 - fres) * max(dot(view.xz, -uSun.xz) * 0.5 + 0.5, 0.3);
  // each swell's body lit through as it rears up, so the sets read as rolling bands
  col = mix(col, uShallow * 1.25 + 0.05, vSwell * 0.32);
  // dancing light on the sand under the shallows
  float ca = noise(p * 3.2 + uTime * 0.35) + noise(p * 4.1 - uTime * 0.3);
  float caustic = smoothstep(0.9, 1.0, 1.0 - abs(ca - 1.0)) * (1.0 - smoothstep(0.1, 1.1, shoreDist));
  col += vec3(0.85, 1.0, 0.95) * caustic * 0.16;

  // the breakers: a lip of foam on each crest as it breaks, white water tumbling down the face, and a lace of
  // foam left on the water behind it
  float churn = fbm(p * 9.0 + uTime * 0.8);
  float x = swellX(p, sd, uTime);
  float size = swellSize(sd);
  float breaking = smoothstep(1.0, 0.45, sd) * size;
  // sections of each crest break at different moments, so the foam is patchy, never a ring round the island
  float breakMask = smoothstep(0.32, 0.68, fbm(p * 2.2 + vec2(uTime * 0.13, -uTime * 0.09) + x * 1.7));
  float lip = smoothstep(0.015, 0.08, x) * (1.0 - smoothstep(0.1, 0.34, x));
  float ahead = smoothstep(0.78, 0.93, x) * (1.0 - smoothstep(0.95, 1.0, x)) * 0.45;
  float lace = smoothstep(0.55, 0.78, fbm(p * 6.0 + vec2(x * 3.0, uTime * 0.1))) * (1.0 - smoothstep(0.12, 0.65, x));
  float whitewater = breaking * breakMask * (lip * (0.45 + 0.55 * churn) + ahead * churn + lace * 0.5);
  // a churning band right against the beach, and the edge of each run-up
  float edge = 1.0 - smoothstep(0.0, 0.06 + 0.07 * churn, shoreDist);
  float crest = smoothstep(0.045, 0.07, vOpen) * 0.2 * smoothstep(0.55, 0.85, noise(p * 5.0)) * (1.0 - smoothstep(1.5, 4.0, shoreDist));
  float foam = clamp(edge * (0.7 + 0.3 * churn) + whitewater + crest + vWash * 0.75 * churn, 0.0, 1.0);
  col = mix(col, uFoam, foam);

  // Fade into the far water so there is no hard horizon.
  float far = smoothstep(uFarStart, uFarStart + 9.0, length(vWorld.xz - uMid));
  col = mix(col, uFar, far);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createWater(
  centres: { x: number; z: number }[],
  shore: number,
  mid: THREE.Vector3,
  radius: number,
) {
  const geom = new THREE.PlaneGeometry(44, 44, 280, 280);
  geom.rotateX(-Math.PI / 2);
  const c = centres.slice(0, MAX_HEXES).map((p) => new THREE.Vector2(p.x, p.z));
  while (c.length < MAX_HEXES) c.push(new THREE.Vector2(999, 999));
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uTime: { value: 0 },
      uCentres: { value: c },
      uCount: { value: Math.min(centres.length, MAX_HEXES) },
      uShore: { value: shore },
      uMid: { value: new THREE.Vector2(mid.x, mid.z) },
      uFarStart: { value: radius + 4.5 },
      uDeep: { value: new THREE.Color(THEME.world.sea.deep) },
      uShallow: { value: new THREE.Color(THEME.world.sea.shallow) },
      uSky: { value: new THREE.Color(THEME.world.sea.sky) },
      uFoam: { value: new THREE.Color(THEME.world.sea.foam) },
      uFar: { value: new THREE.Color(THEME.world.sea.far) },
      uSun: { value: new THREE.Vector3(0.45, 0.8, 0.35).normalize() },
      // frequency, amplitude, speed, phase
      uWaves: {
        value: [
          new THREE.Vector4(1.1, 0.03, 1.1, 0),
          new THREE.Vector4(1.7, 0.018, 1.5, 1.3),
          new THREE.Vector4(2.9, 0.01, 2.2, 2.1),
          new THREE.Vector4(4.3, 0.006, 2.9, 0.4),
          new THREE.Vector4(0.6, 0.02, 0.7, 3.0),
          new THREE.Vector4(6.1, 0.0035, 3.6, 1.7),
          new THREE.Vector4(8.3, 0.0022, 4.3, 5.2),
        ],
      },
      uDirs: {
        value: [
          new THREE.Vector2(1, 0.3),
          new THREE.Vector2(-0.4, 1),
          new THREE.Vector2(0.7, -0.8),
          new THREE.Vector2(-1, -0.2),
          new THREE.Vector2(0.2, 1),
          new THREE.Vector2(0.9, 0.6),
          new THREE.Vector2(-0.6, 0.8),
        ],
      },
    },
  });
  const mesh = new THREE.Mesh(geom, material);
  mesh.receiveShadow = false;
  return {
    mesh,
    tick(t: number) {
      material.uniforms.uTime!.value = t;
    },
  };
}
