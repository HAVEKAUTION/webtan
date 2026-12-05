/**
 * The static island (split out of scene.ts, D270): beach plinths, painted tiles, scenery props, number tokens,
 * harbour piers and signs, the ocean and the seascape. Built once per board; scene.ts keeps what it needs to animate.
 */
import * as THREE from 'three';
import type { Board as BoardData } from '@webtan/engine';
import { geometry, HEX_R } from '../ui/Board';
import { THEME } from '../ui/theme';
import { Kit } from './kit';
import { pier, portSign, tokenMesh } from './pieces';
import { buildProps } from './props';
import { groundLayout, paintGround } from '../ui/groundPaint';
import { createWater } from './water';
import { addWind, type WindUniforms } from './wind';
import { createSeascape, type Mooring, type Seascape } from './seascape';

// Owner: a gentler rise, so the sea can wash up over the beach and the piers.
export const TOP = 0.16; // tile surface height above the still water line
export const BEACH_TOP = 0.04;
export const BEACH_R = 1.1;

export interface Island {
  hexPos: THREE.Vector3[];
  vertPos: THREE.Vector3[];
  edgeSeg: { mid: THREE.Vector3; len: number; ang: number }[];
  centre: THREE.Vector3;
  radius: number;
  tileTops: THREE.MeshStandardMaterial[];
  tiles: THREE.Mesh[];
  spinners: THREE.Object3D[];
  signs: THREE.Object3D[];
  tokens: THREE.Object3D[];
  wind: WindUniforms | null;
  water: ReturnType<typeof createWater>;
  sea: Seascape;
}

/** Builds the island for `board` into `world` (already cleared) and returns the parts the scene animates. */
export function buildIsland(board: BoardData, world: THREE.Group): Island {
  const isl = {
    tileTops: [],
    tiles: [],
    spinners: [],
    signs: [],
    tokens: [],
    wind: null,
    radius: 3,
  } as unknown as Island;
  const g = geometry(board);
  const w = (p: { x: number; y: number }, y = TOP) => new THREE.Vector3(p.x / HEX_R, y, p.y / HEX_R);
  isl.hexPos = g.hex.map((p) => w(p));
  isl.vertPos = g.vertex.map((p) => w(p));
  isl.edgeSeg = g.edge.map((s) => {
    const a = w({ x: s.x1, y: s.y1 });
    const b = w({ x: s.x2, y: s.y2 });
    return { mid: a.clone().lerp(b, 0.5), len: a.distanceTo(b), ang: Math.atan2(-(b.z - a.z), b.x - a.x) };
  });
  isl.centre = isl.hexPos.reduce((acc, p) => acc.add(p), new THREE.Vector3()).divideScalar(isl.hexPos.length);
  isl.centre.y = 0;
  isl.radius = Math.max(...isl.hexPos.map((p) => Math.hypot(p.x - isl.centre.x, p.z - isl.centre.z))) + 1.3;

  // beach plinths, then tiles
  const beachGeom = hexPrism(BEACH_R, -0.9, BEACH_TOP, 0.015);
  const beachMat = new THREE.MeshStandardMaterial({
    color: THEME.world.beach,
    flatShading: true,
    roughness: 0.95,
  });
  const side = new THREE.MeshStandardMaterial({
    color: THEME.world.islandSide,
    flatShading: true,
    roughness: 0.9,
  });
  const kit = new Kit();
  const gems = new Kit();
  const propMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
  });
  isl.wind = addWind(propMat);
  board.hexes.forEach((hex, h) => {
    const p = isl.hexPos[h]!;
    const beach = new THREE.Mesh(beachGeom, beachMat);
    beach.position.set(p.x, 0, p.z);
    beach.receiveShadow = true;
    world.add(beach);

    const jitter = (((h * 7919) % 13) / 13 - 0.5) * 0.012;
    const top = TOP + jitter;
    // The painted landscape covers the whole top (owner: tiles like painted board tiles). The cap's UVs are
    // tile units [-1, 1], so the texture is mapped onto that square.
    const ground = new THREE.CanvasTexture(paintGround(hex.terrain, h, 512));
    ground.colorSpace = THREE.SRGBColorSpace;
    ground.anisotropy = 4;
    ground.repeat.set(0.5, 0.5);
    ground.offset.set(0.5, 0.5);
    const topMat = new THREE.MeshStandardMaterial({
      map: ground,
      color: '#ffffff',
      flatShading: true,
      roughness: 0.92,
      emissive: '#000000',
    });
    isl.tileTops.push(topMat);
    const tile = new THREE.Mesh(hexPrism(0.997, -0.9, top, 0.018), [topMat, side]);
    tile.position.set(p.x, 0, p.z);
    tile.receiveShadow = true;
    tile.castShadow = true;
    tile.userData = { kind: 'hex', id: h };
    isl.tiles.push(tile);
    world.add(tile);

    const layout = groundLayout(hex.terrain, h);
    const out = buildProps(kit, gems, hex.terrain, h + 1, layout, p.x, top, p.z, propMat, world);
    isl.spinners.push(...out.spinners);

    if (hex.number !== undefined && hex.number !== null) {
      const t = tokenMesh(hex.number);
      t.position.set(p.x, top + 0.025, p.z);
      t.userData.y = top + 0.025;
      world.add(t);
      isl.tokens.push(t);
    }
  });
  const props = kit.build(propMat);
  if (props) world.add(props);
  const shiny = gems.build(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.15,
      metalness: 0.55,
      emissive: THEME.world.nightGlow,
    }),
  );
  if (shiny) world.add(shiny);

  // harbours: a pier from the coast to a sign in the water; ships tie up beside the pier's end
  const moorings: Mooring[] = [];
  g.port.forEach((port, i) => {
    const a = w(port.v[0]!, BEACH_TOP);
    const b = w(port.v[1]!, BEACH_TOP);
    const coast = a.clone().lerp(b, 0.5);
    const sign = w({ x: port.x, y: port.y }, 0);
    const out = sign.clone().sub(coast).setY(0).normalize();
    const end = coast.clone().addScaledVector(out, 0.55);
    end.y = BEACH_TOP;
    world.add(pier(coast.clone().addScaledVector(out, -0.1), end));
    const s = portSign(port.type);
    s.position.set(end.x, BEACH_TOP, end.z);
    world.add(s);
    isl.signs.push(s);
    const side = new THREE.Vector3(-out.z, 0, out.x);
    // beyond the pier's end and a little to one side, so a ship (about 1.25 long) never sits on the pier or
    // its sign; it lies bow out to sea, in line with the pier
    const moor = end.clone().addScaledVector(out, 1.0).addScaledVector(side, 0.3);
    moorings.push({ port: i, x: moor.x, z: moor.z, heading: Math.atan2(-out.z, out.x) });
  });

  // ocean
  isl.water = createWater(
    isl.hexPos.map((p) => ({ x: p.x, z: p.z })),
    BEACH_R,
    isl.centre,
    isl.radius,
  );
  isl.sea = createSeascape(isl.centre, isl.radius, board.hexes.length * 7 + 3, moorings);
  world.add(isl.sea.group);
  isl.water.mesh.position.set(isl.centre.x, 0, isl.centre.z);
  world.add(isl.water.mesh);
  return isl;
}

/** A pointy-top hex prism from y0 up to y1 (top face = group 0, sides = group 1). */
export function hexPrism(radius: number, y0: number, y1: number, bevel: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) {
    const a = ((-30 + 60 * k) * Math.PI) / 180;
    const x = Math.cos(a) * (radius - bevel);
    const y = -Math.sin(a) * (radius - bevel); // shape y becomes world -z
    if (k === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: y1 - y0 - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  g.translate(0, y1 - g.boundingBox!.max.y, 0);
  return g;
}
