/**
 * Wind over the land (owner 2026-12-03: "if there are wave physics, would there not be wind affecting the leaves,
 * wheat and windmills?"). The same wind the ships sail by (sails.ts windAt) bends tree tops and wheat downwind,
 * with a gusting ripple that travels across the island. Done in the vertex shader of the merged props mesh, using
 * each vertex's height above its ground (Kit.sway), so it costs nothing per frame on the CPU. Still with reduced
 * motion (time 0, no wind).
 */
import * as THREE from 'three';
import { windAt } from './sails';

export interface WindUniforms {
  uWindTime: { value: number };
  uWind: { value: THREE.Vector2 };
}

/** Makes `material` sway vertices that carry a `sway` height. Returns the uniforms to update each frame. */
export function addWind(material: THREE.Material): WindUniforms {
  const u: WindUniforms = { uWindTime: { value: 0 }, uWind: { value: new THREE.Vector2() } };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = u.uWindTime;
    shader.uniforms.uWind = u.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float sway;
uniform float uWindTime;
uniform vec2 uWind;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
// lean downwind, plus a gust ripple travelling across the island; tops move most
float swayAmt = sway * sway * 0.6 + sway * 0.03;
float ripple = 0.55 + 0.45 * sin(uWindTime * 2.1 - dot(position.xz, normalize(uWind + vec2(1e-4))) * 3.0);
float flutter = sin(uWindTime * 6.3 + position.x * 13.0 + position.z * 11.0) * 0.25;
transformed.xz += uWind * swayAmt * (ripple + flutter);`,
      );
  };
  material.customProgramCacheKey = () => 'webtan-wind';
  return u;
}

/** Per frame: the wind at time `t` (seconds), or none when still. */
export function tickWind(u: WindUniforms, t: number, still: boolean) {
  if (still) {
    u.uWind.value.set(0, 0);
    return;
  }
  const w = windAt(t);
  u.uWindTime.value = t;
  u.uWind.value.set(Math.cos(w.dir), Math.sin(w.dir)).multiplyScalar(w.strength);
}

/** How far the windmill sails turn by: faster in a stronger wind. */
export function sailSpeed(t: number): number {
  return 0.6 + windAt(t).strength * 1.4;
}
