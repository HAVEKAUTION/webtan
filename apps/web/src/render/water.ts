/**
 * The ocean (owner request: "a basic water simulation", waves washing against the raised tiles).
 * A finely divided plane displaced by a sum of travelling waves in the vertex shader. The fragment shader shades it
 * from shallow turquoise near the island to deep teal, adds sun glints and sky reflection, and draws foam where
 * the water meets the island's walls plus surf lines rolling in towards the shore.
 */
import * as THREE from 'three';

export const MAX_HEXES = 128;

const vertex = /* glsl */ `
uniform float uTime;
uniform vec2 uCentres[${MAX_HEXES}];
uniform int uCount;
uniform float uShore;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;
varying float vWash;

float hexDistV(vec2 p) {
  vec2 q = abs(p);
  return max(q.x, q.x * 0.5 + q.y * 0.8660254) / 0.8660254;
}

// direction (xz), frequency, amplitude, speed
const int N = 5;
uniform vec4 uWaves[N];
uniform vec2 uDirs[N];

void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float h = 0.0;
  vec2 grad = vec2(0.0);
  for (int i = 0; i < N; i++) {
    vec2 d = normalize(uDirs[i]);
    float f = uWaves[i].x;
    float a = uWaves[i].y;
    float s = uWaves[i].z;
    float ph = dot(d, w.xz) * f + uTime * s + uWaves[i].w;
    h += a * sin(ph);
    grad += a * f * cos(ph) * d;
  }
  // Surge at the shore (owner: waves crashing up onto the beach and the piers). Signed distance from the beach
  // edge, in tile radii: negative = over the beach, where only the outer rim gets washed.
  float d = 99.0;
  for (int i = 0; i < ${MAX_HEXES}; i++) {
    if (i >= uCount) break;
    d = min(d, hexDistV(w.xz - uCentres[i]));
  }
  float sd = d - uShore;
  float reach = smoothstep(-0.1, 0.0, sd) * (1.0 - smoothstep(0.0, 0.7, sd));
  float surge = sin(uTime * 1.25 - sd * 7.0 + sin(w.x * 1.7 + w.z * 1.3) * 1.5);
  float wash = reach * (0.028 + 0.034 * surge);
  h = h * smoothstep(-0.1, 0.25, sd) + wash;
  vWash = reach * smoothstep(0.2, 1.0, surge);
  w.y += h;
  vHeight = h;
  vNormal = normalize(vec3(-grad.x, 1.0, -grad.y));
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const fragment = /* glsl */ `
uniform float uTime;
uniform vec2 uCentres[${MAX_HEXES}];
uniform int uCount;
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
uniform vec2 uMid;
uniform float uFarStart;

// Distance in "hex radii" from a pointy-top hex centre (1.0 on the tile's edge).
float hexDist(vec2 p) {
  vec2 q = abs(p);
  return max(q.x, q.x * 0.5 + q.y * 0.8660254) / 0.8660254;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  // Distance from the island (in tile radii) and from the board's middle.
  float d = 99.0;
  for (int i = 0; i < ${MAX_HEXES}; i++) {
    if (i >= uCount) break;
    d = min(d, hexDist(vWorld.xz - uCentres[i]));
  }
  float shoreDist = max(d - uShore, 0.0);

  vec3 n = normalize(vNormal + vec3(noise(vWorld.xz * 6.0 + uTime * 0.6) - 0.5, 0.0, noise(vWorld.xz * 6.0 - uTime * 0.5) - 0.5) * 0.12);
  vec3 view = normalize(cameraPosition - vWorld);

  vec3 water = mix(uShallow, uDeep, smoothstep(0.0, 2.2, shoreDist));
  float diffuse = max(dot(n, uSun), 0.0);
  float fres = pow(1.0 - max(dot(n, view), 0.0), 3.0);
  float spec = pow(max(dot(reflect(-uSun, n), view), 0.0), 90.0);
  vec3 col = water * (0.6 + 0.4 * diffuse) + uSky * fres * 0.45 + vec3(1.0, 0.95, 0.85) * spec * 0.9;

  // Foam: a churning band right against the walls, and surf lines rolling in towards the shore.
  float churn = noise(vWorld.xz * 9.0 + uTime * 0.8);
  float edge = 1.0 - smoothstep(0.0, 0.07 + 0.06 * churn, shoreDist);
  float surfPhase = shoreDist * 9.0 + uTime * 1.7 + noise(vWorld.xz * 2.0) * 3.0;
  float surf = smoothstep(0.82, 0.98, sin(surfPhase)) * (1.0 - smoothstep(0.05, 0.75, shoreDist));
  surf *= smoothstep(0.35, 0.65, noise(vWorld.xz * 4.0 + uTime * 0.3));
  float crest = smoothstep(0.05, 0.075, vHeight) * 0.18 * smoothstep(0.55, 0.85, noise(vWorld.xz * 5.0)) * (1.0 - smoothstep(1.5, 4.0, shoreDist));
  float foam = clamp(edge * (0.75 + 0.25 * churn) + surf * 0.8 + crest + vWash * 0.7 * churn, 0.0, 1.0);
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
  const geom = new THREE.PlaneGeometry(44, 44, 220, 220);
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
      uDeep: { value: new THREE.Color('#12485a') },
      uShallow: { value: new THREE.Color('#2f9fae') },
      uSky: { value: new THREE.Color('#bfe3ea') },
      uFoam: { value: new THREE.Color('#f3fbfa') },
      uFar: { value: new THREE.Color('#0d3442') },
      uSun: { value: new THREE.Vector3(0.45, 0.8, 0.35).normalize() },
      // frequency, amplitude, speed, phase
      uWaves: {
        value: [
          new THREE.Vector4(1.1, 0.03, 1.1, 0),
          new THREE.Vector4(1.7, 0.018, 1.5, 1.3),
          new THREE.Vector4(2.9, 0.01, 2.2, 2.1),
          new THREE.Vector4(4.3, 0.006, 2.9, 0.4),
          new THREE.Vector4(0.6, 0.02, 0.7, 3.0),
        ],
      },
      uDirs: {
        value: [
          new THREE.Vector2(1, 0.3),
          new THREE.Vector2(-0.4, 1),
          new THREE.Vector2(0.7, -0.8),
          new THREE.Vector2(-1, -0.2),
          new THREE.Vector2(0.2, 1),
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
