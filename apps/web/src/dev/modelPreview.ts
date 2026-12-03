/**
 * Dev-only close-up of one islet (not part of the build: Vite builds index.html only). Open
 * http://127.0.0.1:5173/model-preview.html?v=paradise&yaw=0.6&pitch=0.35&dist=1.4&tx=0.9&ty=0.2&tz=0&t=10
 * to check a model at a given angle and moment (t = seconds into Jimbob's cycle; omit to let it run).
 */
import * as THREE from 'three';
import { islet, ship, type Variant } from '../render/seascape';
import { robberMesh } from '../render/pieces';
import type { Jimbob } from '../render/jimbob';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const variant = (q.get('v') ?? 'paradise') as Variant | 'ship' | 'robber';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd3e0');
scene.add(new THREE.HemisphereLight('#ffffff', '#3e6a5a', 1.4));
const sun = new THREE.DirectionalLight('#fff3dd', 2.2);
sun.position.set(3, 5, 2);
scene.add(sun);
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#2f8aa0', roughness: 0.4 }),
);
scene.add(water);

const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
const glow = new THREE.MeshStandardMaterial({
  color: '#ffe9a0',
  emissive: '#ffcc55',
  emissiveIntensity: 1.2,
});
// v=ship: one trading ship (rotate with yaw; heel and turn to check the rig)
const boat = variant === 'ship' ? ship(q.get('color') ?? '#c0392b', num('seed', 101), material) : null;
const g =
  variant === 'robber'
    ? robberMesh()
    : boat
      ? boat.g
      : islet(num('seed', 101), variant as Variant, material, glow);
if (boat) {
  g.rotation.order = 'YXZ';
  g.rotation.set(num('heel', 0), num('heading', 0), 0);
}
scene.add(g);
const jim = g.userData.jimbob as Jimbob | undefined;

const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.01, 100);
const target = new THREE.Vector3(num('tx', 0.6), num('ty', 0.1), num('tz', 0));
const yaw = num('yaw', 0.6);
const pitch = num('pitch', 0.4);
const dist = num('dist', 2);
camera.position.set(
  target.x + Math.cos(pitch) * Math.cos(yaw) * dist,
  target.y + Math.sin(pitch) * dist,
  target.z + Math.cos(pitch) * Math.sin(yaw) * dist,
);
camera.lookAt(target);

const fixed = q.has('t') ? num('t', 0) : null;
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = fixed ?? clock.getElapsedTime();
  jim?.tick(t);
  boat?.rig.update(t, num('heading', 0), 0.03);
  renderer.render(scene, camera);
});
