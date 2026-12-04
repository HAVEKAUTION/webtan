/**
 * The 3D board (M4, ART_DIRECTION.md): raised hex tiles standing in an animated ocean, procedural scenery,
 * pieces that drop in, and a camera you can pan, zoom, tilt and turn with mouse, trackpad or touch.
 * Reads only what the UI passes in (PlayerView + highlights); clicks are reported back, never applied here.
 */
import { uiSize } from '../uiScale';
import { addWind, sailSpeed, tickWind, type WindUniforms } from './wind';
import * as THREE from 'three';
import type { Board as BoardData, PlayerView } from '@webtan/engine';
import { geometry, HEX_R, type BoardTargets, type Ghost } from '../ui/Board';
import { THEME, playerColor } from '../ui/theme';
import { Kit } from './kit';
import {
  HIGHLIGHT,
  RING_SOFT,
  PICK,
  cityMesh,
  ghostMaterial,
  pier,
  portSign,
  roadMesh,
  robberMesh,
  settlementMesh,
  tokenMesh,
} from './pieces';
import { buildProps } from './props';
import { groundLayout, paintGround } from '../ui/groundPaint';
import { createWater } from './water';
import { calmMotion } from '../ui/motion';
import { frameGap, shouldDraw } from './pacing';
import { glowLevels, type Glow } from './glow';
import { Dice3D } from './dice3d';
import { createSeascape, type Mooring, type Seascape } from './seascape';

// Owner: a gentler rise, so the sea can wash up over the beach and the piers.
const TOP = 0.16; // tile surface height above the still water line
const BEACH_TOP = 0.04;
const BEACH_R = 1.1;
const DROP_MS = 420;
const PIECE_SCALE = 2.15;
/** Placed settlements and cities (board visual pass, D230): bigger so they read from the home view. */
const BUILDING_SCALE = 1.85;

export interface Handlers {
  onVertex?: (v: number) => void;
  onEdge?: (e: number) => void;
  onHex?: (h: number) => void;
  onVictim?: (p: number) => void;
  /** Any tile clicked where nothing else was (explain mode). */
  onTile?: (h: number) => void;
  /** A click near a corner or edge that is not a target, so the game can say why (build feedback). */
  onMiss?: (spot: { kind: 'vertex' | 'edge'; id: number }) => void;
}

interface Pt {
  x: number;
  y: number;
}

type Anim = {
  obj: THREE.Object3D;
  start: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  ms: number;
  hop?: boolean;
  base?: number;
};

export class BoardScene {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  private clock = new THREE.Timer();
  private raf = 0;
  private lastInput = performance.now();
  private lastDraw = 0;
  private touch = false;
  private onInput = () => {
    this.lastInput = performance.now();
  };
  private boardRef: BoardData | null = null;
  private boardKeyStr = '';
  private world = new THREE.Group(); // static island
  private piecesG = new THREE.Group();
  private targetsG = new THREE.Group();
  private hexPos: THREE.Vector3[] = [];
  private vertPos: THREE.Vector3[] = [];
  private edgeSeg: { mid: THREE.Vector3; len: number; ang: number }[] = [];
  private tileTops: THREE.MeshStandardMaterial[] = [];
  private tiles: THREE.Mesh[] = [];
  private spinners: THREE.Object3D[] = [];
  private wind: WindUniforms | null = null;
  private sailAngle = 0;
  private lastT = 0;
  private signs: THREE.Object3D[] = [];
  private tokens: THREE.Object3D[] = [];
  private water: ReturnType<typeof createWater> | null = null;
  private sea: Seascape | null = null;
  private pieces = new Map<string, THREE.Object3D>();
  private robber: THREE.Object3D | null = null;
  private robberHex: number | null = null;
  private anims: Anim[] = [];
  private pulsing: THREE.Object3D[] = [];
  /**
   * Robber targets (owner 2026-12-02: "the pulsing when a robber is selected is a little too much"): a still, soft
   * ring on every hex it can move to; the one under the pointer lights up instead of everything pulsing.
   */
  private hexRings = new Map<THREE.Object3D, THREE.Mesh>();
  private litRing: THREE.Mesh | null = null;
  private glow: Glow | null = null;
  private lastRollKey = '';
  /** Dice tossed onto the board on each roll (dice3d.ts). */
  private dice3d = new Dice3D();
  private firstUpdate = true;
  private radius = 3;
  private centre = new THREE.Vector3();
  private handlers: Handlers = {};
  private pickables: THREE.Object3D[] = [];
  private hexTargets = new Set<number>();

  // camera rig
  private target = new THREE.Vector3();
  private dist = 10;
  private yaw = 0;
  private pitch = 0.62;
  /** Main-menu backdrop: the camera circles the island slowly on its own. */
  private attract = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Phones and tablets: fewer pixels and a smaller shadow map keep the frame rate up.
    const touch = window.matchMedia('(pointer: coarse)').matches;
    this.touch = touch;
    for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove'] as const)
      window.addEventListener(ev, this.onInput, { passive: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral, not ACES (owner 2026-12-05: wheat and forest looked washed out next to the 2D board): ACES bleaches
    // saturated yellows and greens; Neutral keeps the painted tiles' colours.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap was removed from three; this is what it fell back to
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.touchAction = 'none';

    this.scene.background = new THREE.Color(THEME.world.sky);
    this.scene.add(new THREE.HemisphereLight(THEME.world.skyLight, THEME.world.groundLight, 1.1));
    const sun = new THREE.DirectionalLight(THEME.world.sun, 2.4);
    sun.position.set(5, 9, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
    sun.shadow.camera.left = -7;
    sun.shadow.camera.right = 7;
    sun.shadow.camera.top = 7;
    sun.shadow.camera.bottom = -7;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(this.world, this.piecesG, this.targetsG, this.dice3d.group);

    this.bindInput();
    this.resize();
    // the interface size changing mid-game (Settings slider) moves the HUD: re-fit the island around it
    this.offZoom = uiSize.subscribe(() => this.resize());
    this.loop();
  }
  private offZoom: () => void;

  setHandlers(h: Handlers) {
    this.handlers = h;
  }

  // ------------------------------------------------------------ board (static)

  private setBoard(board: BoardData) {
    this.boardRef = board;
    this.clearGroup(this.world);
    this.clearGroup(this.piecesG);
    this.pieces.clear();
    this.robber = null;
    this.spinners = [];
    this.signs = [];
    this.tokens = [];
    this.tileTops = [];
    this.tiles = [];
    const g = geometry(board);
    const w = (p: { x: number; y: number }, y = TOP) => new THREE.Vector3(p.x / HEX_R, y, p.y / HEX_R);
    this.hexPos = g.hex.map((p) => w(p));
    this.vertPos = g.vertex.map((p) => w(p));
    this.edgeSeg = g.edge.map((s) => {
      const a = w({ x: s.x1, y: s.y1 });
      const b = w({ x: s.x2, y: s.y2 });
      return { mid: a.clone().lerp(b, 0.5), len: a.distanceTo(b), ang: Math.atan2(-(b.z - a.z), b.x - a.x) };
    });
    this.centre = this.hexPos
      .reduce((acc, p) => acc.add(p), new THREE.Vector3())
      .divideScalar(this.hexPos.length);
    this.centre.y = 0;
    this.radius =
      Math.max(...this.hexPos.map((p) => Math.hypot(p.x - this.centre.x, p.z - this.centre.z))) + 1.3;

    // beach plinths, then tiles
    const beachGeom = this.hexPrism(BEACH_R, -0.9, BEACH_TOP, 0.015);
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
    this.wind = addWind(propMat);
    board.hexes.forEach((hex, h) => {
      const p = this.hexPos[h]!;
      const beach = new THREE.Mesh(beachGeom, beachMat);
      beach.position.set(p.x, 0, p.z);
      beach.receiveShadow = true;
      this.world.add(beach);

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
      this.tileTops.push(topMat);
      const tile = new THREE.Mesh(this.hexPrism(0.997, -0.9, top, 0.018), [topMat, side]);
      tile.position.set(p.x, 0, p.z);
      tile.receiveShadow = true;
      tile.castShadow = true;
      tile.userData = { kind: 'hex', id: h };
      this.tiles.push(tile);
      this.world.add(tile);

      const layout = groundLayout(hex.terrain, h);
      const out = buildProps(kit, gems, hex.terrain, h + 1, layout, p.x, top, p.z, propMat, this.world);
      this.spinners.push(...out.spinners);

      if (hex.number !== undefined && hex.number !== null) {
        const t = tokenMesh(hex.number);
        t.position.set(p.x, top + 0.025, p.z);
        t.userData.y = top + 0.025;
        this.world.add(t);
        this.tokens.push(t);
      }
    });
    const props = kit.build(propMat);
    if (props) this.world.add(props);
    const shiny = gems.build(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.15,
        metalness: 0.55,
        emissive: THEME.world.nightGlow,
      }),
    );
    if (shiny) this.world.add(shiny);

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
      this.world.add(pier(coast.clone().addScaledVector(out, -0.1), end));
      const s = portSign(port.type);
      s.position.set(end.x, BEACH_TOP, end.z);
      this.world.add(s);
      this.signs.push(s);
      const side = new THREE.Vector3(-out.z, 0, out.x);
      // beyond the pier's end and a little to one side, so a ship (about 1.25 long) never sits on the pier or
      // its sign; it lies bow out to sea, in line with the pier
      const moor = end.clone().addScaledVector(out, 1.0).addScaledVector(side, 0.3);
      moorings.push({ port: i, x: moor.x, z: moor.z, heading: Math.atan2(-out.z, out.x) });
    });

    // ocean
    this.water = createWater(
      this.hexPos.map((p) => ({ x: p.x, z: p.z })),
      BEACH_R,
      this.centre,
      this.radius,
    );
    this.sea = createSeascape(this.centre, this.radius, board.hexes.length * 7 + 3, moorings);
    this.world.add(this.sea.group);
    this.water.mesh.position.set(this.centre.x, 0, this.centre.z);
    this.world.add(this.water.mesh);
    this.resetView();
  }

  /** A pointy-top hex prism from y0 up to y1 (top face = group 0, sides = group 1). */
  private hexPrism(radius: number, y0: number, y1: number, bevel: number): THREE.BufferGeometry {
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

  // ------------------------------------------------------------ dynamic state

  update(view: PlayerView, targets: BoardTargets, ghost: Ghost | null, activeColor: string) {
    // Online every message brings a fresh copy of the same board: rebuild (and recentre the camera) only for a
    // really different island, never for a build, a card or a trade (owner 2026-12-01: flashing, camera resets).
    if (view.board !== this.boardRef) {
      const key = boardKey(view.board);
      if (key === this.boardKeyStr) this.boardRef = view.board;
      else {
        this.boardKeyStr = key;
        this.setBoard(view.board);
      }
    }
    const now = performance.now();

    // pieces: add new ones (dropping in), remove gone ones
    const want = new Map<string, () => THREE.Object3D>();
    view.vertices.forEach((b, v) => {
      if (!b) return;
      const key = `v${v}:${b.kind}:${b.owner}`;
      want.set(key, () => {
        const m =
          b.kind === 'settlement' ? settlementMesh(playerColor(b.owner)) : cityMesh(playerColor(b.owner));
        m.position.copy(this.vertPos[v]!);
        m.scale.setScalar(BUILDING_SCALE);
        m.rotation.y = ((v * 37) % 6) * (Math.PI / 3);
        return m;
      });
    });
    view.edges.forEach((owner, e) => {
      if (owner === null) return;
      want.set(`e${e}:${owner}`, () => {
        const s = this.edgeSeg[e]!;
        const m = roadMesh(playerColor(owner), s.len * 0.7);
        m.position.copy(s.mid);
        m.rotation.y = s.ang;
        return m;
      });
    });
    for (const [key, obj] of this.pieces) {
      if (!want.has(key)) {
        this.piecesG.remove(obj);
        this.pieces.delete(key);
      }
    }
    for (const [key, make] of want) {
      if (this.pieces.has(key)) continue;
      const obj = make();
      this.piecesG.add(obj);
      this.pieces.set(key, obj);
      if (!this.firstUpdate) {
        const to = obj.position.clone();
        const from = to.clone().add(new THREE.Vector3(0, 0.9, 0));
        obj.position.copy(from);
        this.anims.push({ obj, start: now, from, to, ms: DROP_MS, base: obj.scale.x });
      }
    }

    // robber: hops to its new tile
    if (!this.robber) {
      this.robber = robberMesh();
      this.piecesG.add(this.robber);
    }
    this.robber.visible = view.robberHex !== null;
    if (view.robberHex !== null && view.robberHex !== this.robberHex) {
      const p = this.hexPos[view.robberHex]!;
      const to = new THREE.Vector3(p.x + 0.42, TOP, p.z + 0.05);
      if (this.robberHex === null || this.firstUpdate) this.robber.position.copy(to);
      else
        this.anims.push({
          obj: this.robber,
          start: now,
          from: this.robber.position.clone(),
          to,
          ms: 600,
          hop: true,
        });
      this.robberHex = view.robberHex;
    }

    // tiles that just produced glow briefly
    const dice = view.turn.dice;
    const rollKey = dice ? `${view.turn.number}:${dice[0]}:${dice[1]}` : '';
    if (rollKey && rollKey !== this.lastRollKey && !this.firstUpdate) {
      const total = dice![0] + dice![1];
      if (!calmMotion())
        this.dice3d.toss(
          dice!,
          this.target,
          this.camera.position,
          TOP,
          now,
          THREE.MathUtils.clamp(0.4 + this.dist * 0.08, 1, 2.2),
        );
      this.glow = {
        hexes: view.board.hexes.flatMap((h, i) => (h.number === total && i !== view.robberHex ? [i] : [])),
        start: now,
      };
    }
    this.lastRollKey = rollKey;

    this.buildTargets(view, targets, ghost, activeColor);
    this.firstUpdate = false;
  }

  private buildTargets(view: PlayerView, targets: BoardTargets, ghost: Ghost | null, activeColor: string) {
    this.clearGroup(this.targetsG, false);
    this.pickables = [];
    this.pulsing = [];
    this.hexRings.clear();
    this.litRing = null;
    this.hexTargets = new Set(targets.hexes ?? []);
    const ring = new THREE.TorusGeometry(0.1, 0.022, 8, 28).rotateX(Math.PI / 2);
    const dot = new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20);
    const active = new THREE.MeshStandardMaterial({
      color: activeColor,
      emissive: activeColor,
      emissiveIntensity: 0.3,
    });
    // See-through copies drawn over everything (owner 2026-12-03: build spots hid behind trees, mountains and
    // buildings): where the scenery covers a spot, its marker still shows through, softly. Clicks already went
    // through (only pickables are hit-tested); now the eye can follow.
    const xray = (color: string, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
    const xHigh = xray(THEME.highlight, 0.45);
    const xActive = xray(activeColor, 0.6);
    const over = <T extends THREE.Object3D>(o: T) => {
      o.renderOrder = 20;
      return o;
    };

    for (const v of targets.vertices ?? []) {
      const p = this.vertPos[v]!;
      const g = new THREE.Group();
      g.position.set(p.x, TOP + 0.03, p.z);
      const r = new THREE.Mesh(ring, HIGHLIGHT);
      const d = new THREE.Mesh(dot, active);
      const pick = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), PICK);
      pick.userData = { kind: 'vertex', id: v };
      const r2 = over(new THREE.Mesh(ring, xHigh));
      g.add(r, d, pick, r2, over(new THREE.Mesh(dot, xActive)));
      this.targetsG.add(g);
      this.pulsing.push(r, r2);
      this.pickables.push(pick);
    }
    // Corners you can't build on (tips): a flat cream disc with an ink cross, not clickable (a click there still
    // reaches the engine, which says why).
    if (targets.blocked?.length) {
      const disc = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24);
      const bar = new THREE.BoxGeometry(0.16, 0.025, 0.04);
      const cream = new THREE.MeshBasicMaterial({ color: THEME.tokenCream });
      const red = new THREE.MeshBasicMaterial({ color: THEME.blocked });
      const xCream = xray(THEME.tokenCream, 0.4);
      const xRed = xray(THEME.blocked, 0.55);
      for (const v of targets.blocked) {
        const p = this.vertPos[v]!;
        const g = new THREE.Group();
        g.position.set(p.x, TOP + 0.02, p.z);
        const a = new THREE.Mesh(bar, red);
        a.rotation.y = Math.PI / 4;
        a.position.y = 0.012;
        const b = new THREE.Mesh(bar, red);
        b.rotation.y = -Math.PI / 4;
        b.position.y = 0.012;
        const xa = over(new THREE.Mesh(bar, xRed));
        xa.rotation.y = Math.PI / 4;
        xa.position.y = 0.012;
        const xb = over(new THREE.Mesh(bar, xRed));
        xb.rotation.y = -Math.PI / 4;
        xb.position.y = 0.012;
        g.add(new THREE.Mesh(disc, cream), a, b, over(new THREE.Mesh(disc, xCream)), xa, xb);
        this.targetsG.add(g);
      }
    }
    for (const e of targets.edges ?? []) {
      const s = this.edgeSeg[e]!;
      const g = new THREE.Group();
      g.position.set(s.mid.x, TOP + 0.03, s.mid.z);
      g.rotation.y = s.ang;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(s.len * 0.6, 0.03, 0.09), HIGHLIGHT);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(s.len * 0.5, 0.04, 0.04), active);
      const pick = new THREE.Mesh(new THREE.BoxGeometry(s.len * 0.8, 0.24, 0.38), PICK);
      pick.userData = { kind: 'edge', id: e };
      const innerGeo = inner.geometry;
      g.add(bar, inner, pick, over(new THREE.Mesh(innerGeo, xActive)));
      this.targetsG.add(g);
      this.pulsing.push(bar);
      this.pickables.push(pick);
    }
    for (const h of targets.hexes ?? []) {
      const p = this.hexPos[h]!;
      const hexRing = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 0.93, 6, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 6),
        HIGHLIGHT,
      );
      hexRing.material = RING_SOFT;
      hexRing.position.set(p.x, TOP + 0.04, p.z);
      this.targetsG.add(hexRing);
      this.hexRings.set(this.tiles[h]!, hexRing);
      this.pickables.push(this.tiles[h]!);
    }
    for (const v of targets.victimVertices ?? []) {
      const b = view.vertices[v];
      if (!b) continue;
      const p = this.vertPos[v]!;
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 32).rotateX(Math.PI / 2), HIGHLIGHT);
      r.position.set(p.x, TOP + 0.03, p.z);
      const pick = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), PICK);
      pick.position.copy(r.position);
      pick.userData = { kind: 'victim', id: b.owner };
      const r2 = over(new THREE.Mesh(r.geometry, xHigh));
      r2.position.copy(r.position);
      this.targetsG.add(r, pick, r2);
      this.pulsing.push(r, r2);
      this.pickables.push(pick);
    }
    if (ghost) {
      const gm = ghostMaterial(activeColor);
      let obj: THREE.Object3D;
      if (ghost.kind === 'road') {
        const s = this.edgeSeg[ghost.id]!;
        obj = roadMesh(activeColor, s.len * 0.7);
        obj.position.copy(s.mid);
        obj.rotation.y = s.ang;
      } else {
        obj = ghost.kind === 'settlement' ? settlementMesh(activeColor) : cityMesh(activeColor);
        obj.position.copy(this.vertPos[ghost.id]!);
        obj.scale.setScalar(PIECE_SCALE);
        obj.userData.base = PIECE_SCALE;
      }
      obj.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          if (o.material instanceof THREE.MeshBasicMaterial)
            o.visible = false; // outline
          else o.material = gm;
          o.castShadow = false;
        }
      });
      obj.position.y += 0.02;
      this.targetsG.add(obj);
      this.pulsing.push(obj);
    }
  }

  // ------------------------------------------------------------ camera

  private placeCamera() {
    const sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.target.x + this.dist * sp * Math.sin(this.yaw),
      this.dist * Math.cos(this.pitch),
      this.target.z + this.dist * sp * Math.cos(this.yaw),
    );
    this.camera.lookAt(this.target);
  }

  /** Turns the slow circling camera of the main menu on (input should be blocked by the caller). */
  setAttract(on: boolean) {
    this.attract = on;
    this.resize();
    if (on) {
      this.resetView();
      this.pitch = 0.42;
      this.dist *= 1.35;
      this.placeCamera();
    }
  }

  resetView() {
    this.target.copy(this.centre);
    this.yaw = 0;
    this.pitch = 0.62;
    const fov = (this.camera.fov * Math.PI) / 180;
    const h = this.container.clientHeight || 1;
    const w = this.container.clientWidth || 1;
    const z = uiSize.zoom; // a bigger interface takes more of the screen (D190)
    const free = this.attract ? 1 : (h - z * (hudTop(h, w) + hudBottom(h, w))) / h;
    const fitV = this.radius / Math.tan(fov / 2) / free;
    const freeW = this.attract ? 1 : (w - z * hudLeft(h, w)) / w;
    // across, the harbour signs stand out past the tiles' radius: leave them room (a tall phone is width-bound)
    const fitH = (this.radius * 1.1) / (Math.tan(fov / 2) * this.camera.aspect) / freeW;
    this.dist = Math.max(fitV, fitH) * 1.02;
    // a tall phone needs the camera further out than a desktop: zooming out must reach at least the home view
    // (it was capped at 26 while a phone's home view is ~33, so the first pinch snapped in; owner 2026-12-03)
    this.maxDist = Math.max(26, this.dist * 1.3);
    this.placeCamera();
  }

  get isHome() {
    return this.yaw === 0 && this.pitch === 0.62 && this.target.equals(this.centre);
  }

  /** Closest the camera may come: near enough to see Jimbob's bucket and a sheep's face (owner 2026-12-01). */
  static readonly MIN_DIST = 1.5;
  private maxDist = 26;

  zoomBy(k: number, at?: Pt) {
    const before = at ? this.groundAt(at) : null;
    this.dist = THREE.MathUtils.clamp(this.dist / k, BoardScene.MIN_DIST, this.maxDist);
    this.placeCamera();
    if (before && at) {
      const after = this.groundAt(at);
      if (after) this.target.add(before.sub(after));
      this.clampTarget();
      this.placeCamera();
    }
  }
  tiltStep() {
    this.pitch = this.pitch >= 1.15 ? 0.15 : Math.min(1.2, this.pitch + 0.3);
    this.placeCamera();
  }
  turnStep() {
    this.yaw += Math.PI / 6;
    this.placeCamera();
  }

  /** Zoomed in, you may wander out to the islets (Jimbob lives on one); zoomed out, the island stays in view. */
  private clampTarget() {
    const d = new THREE.Vector3(this.target.x - this.centre.x, 0, this.target.z - this.centre.z);
    const reach = this.radius + THREE.MathUtils.clamp(16 - this.dist, 0, 9);
    if (d.length() > reach) d.setLength(reach);
    this.target.set(this.centre.x + d.x, 0, this.centre.z + d.z);
  }

  private ndc(p: Pt) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((p.x - r.left) / r.width) * 2 - 1, -((p.y - r.top) / r.height) * 2 + 1);
  }

  /** Where a screen point hits the water plane (y = 0). */
  private groundAt(p: Pt): THREE.Vector3 | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(this.ndc(p), this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  private pan(dx: number, dy: number) {
    const h = this.renderer.domElement.clientHeight || 1;
    const wpp = (2 * this.dist * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.target
      .addScaledVector(right, -dx * wpp)
      .addScaledVector(fwd, (dy * wpp) / Math.max(0.35, Math.cos(this.pitch)));
    this.clampTarget();
    this.placeCamera();
  }

  // ------------------------------------------------------------ input

  private bindInput() {
    const el = this.renderer.domElement;
    const pts = new Map<number, Pt>();
    let button = 0;
    let moved = false;
    let last: Pt = { x: 0, y: 0 };
    let pinch: { dist: number; ang: number; mid: Pt } | null = null;
    /** Two fingers: decided from the first few pixels, then kept for the gesture (like map apps). */
    let mode: 'undecided' | 'tilt' | 'pinch' = 'undecided';
    let start: { dist: number; ang: number; mid: Pt } | null = null;
    const two = () => {
      const [a, b] = [...pts.values()] as [Pt, Pt];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
        ang: Math.atan2(b.y - a.y, b.x - a.x),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
    };

    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // iPhone browsers (Safari, Discord's in-app view) send their own pinch gestures to zoom the whole page, which
    // fought ours (owner 2026-12-03: "mobile zoom broken"): the board keeps them.
    for (const g of ['gesturestart', 'gesturechange', 'gestureend'])
      el.addEventListener(g, (e) => e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture(e.pointerId);
      if (pts.size === 1) {
        button = e.button;
        moved = false;
        last = { x: e.clientX, y: e.clientY };
        pinch = null;
      } else if (pts.size === 2) {
        moved = true;
        pinch = two();
        start = pinch;
        mode = 'undecided';
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) {
        this.hover({ x: e.clientX, y: e.clientY });
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2 && pinch) {
        const t = two();
        if (mode === 'undecided' && start) {
          const dy = t.mid.y - start.mid.y;
          const dx = t.mid.x - start.mid.x;
          const spread = Math.abs(t.dist - start.dist);
          // both fingers sliding up or down together, not apart: tilt
          if (Math.abs(dy) > 12 && spread < Math.abs(dy) * 0.5 && Math.abs(dx) < Math.abs(dy) * 0.7)
            mode = 'tilt';
          else if (Math.hypot(dx, dy) > 12 || spread > 12) mode = 'pinch';
        }
        if (mode === 'tilt') {
          this.pitch = THREE.MathUtils.clamp(this.pitch - (t.mid.y - pinch.mid.y) * 0.006, 0.12, 1.25);
          this.placeCamera();
        } else if (mode === 'pinch') {
          this.pan(t.mid.x - pinch.mid.x, t.mid.y - pinch.mid.y);
          this.zoomBy(t.dist / pinch.dist, t.mid);
          this.yaw -= t.ang - pinch.ang;
          this.placeCamera();
        }
        pinch = t;
        return;
      }
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      if (!moved && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 6) return;
      moved = true;
      last = { x: e.clientX, y: e.clientY };
      if (button === 2 || e.shiftKey) {
        this.yaw -= dx * 0.006;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.005, 0.12, 1.25);
        this.placeCamera();
      } else {
        this.pan(dx, dy);
      }
    });
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0 && !moved && e.type === 'pointerup' && e.button === 0)
        this.click({ x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        const p = [...pts.values()][0]!;
        last = { ...p };
        pinch = null;
      }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        // finer steps (owner 2026-12-01); trackpad pinches arrive as ctrl+wheel
        const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.006 : 0.0009));
        this.zoomBy(k, { x: e.clientX, y: e.clientY });
      },
      { passive: false },
    );
    // Double-click on open sea recentres. Never on a build spot, tile or piece: placing a piece is two quick
    // clicks (choose, confirm) and must keep the player's view (owner 2026-12-01). Nor on the fisherman.
    el.addEventListener('dblclick', (e) => {
      const p = { x: e.clientX, y: e.clientY };
      if (this.onFisher(p) || this.pick(p) || this.onIsland(p)) return;
      this.resetView();
    });
  }

  /** Where a tile's centre is on screen (client pixels), for the resource cards that fly out of it. */
  hexScreen(h: number): { x: number; y: number } | null {
    const p = this.hexPos[h];
    if (!p) return null;
    const v = p.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** Is this screen point over the island's tiles (or the pieces on them)? */
  private onIsland(p: Pt): boolean {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(this.ndc(p), this.camera);
    return ray.intersectObjects([...this.tiles, this.piecesG], true).length > 0;
  }

  private pick(p: Pt): THREE.Object3D | null {
    if (!this.pickables.length) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(this.ndc(p), this.camera);
    const hit = ray.intersectObjects(this.pickables, false)[0];
    return hit ? hit.object : null;
  }

  private hover(p: Pt) {
    const hit = this.pick(p);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    const ring = (hit && this.hexRings.get(hit)) || null;
    if (ring === this.litRing) return;
    if (this.litRing) {
      this.litRing.material = RING_SOFT;
      this.litRing.scale.setScalar(1);
    }
    if (ring) {
      ring.material = HIGHLIGHT;
      ring.scale.setScalar(1.06);
    }
    this.litRing = ring;
  }

  /** A harbour trade at board port `port`: a ship sails in for the goods. */
  callShip(port: number) {
    this.sea?.callShip(port);
  }

  /** Clicks on the fisherman (seascape.ts); every fifth one, he says it. */
  private fisherClicks = 0;

  private onFisher(p: Pt): boolean {
    const fisher = this.sea?.fisherPick;
    if (!fisher) return false;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(this.ndc(p), this.camera);
    return ray.intersectObject(fisher, false).length > 0;
  }

  /** The corner or edge nearest a click on the board, if the click was close to one. */
  private nearestSpot(p: Pt): { kind: 'vertex' | 'edge'; id: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(this.ndc(p), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
    const at = ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (!at) return null;
    let best: { kind: 'vertex' | 'edge'; id: number } | null = null;
    let bestD = 0.35;
    this.vertPos.forEach((v, id) => {
      const d = Math.hypot(v.x - at.x, v.z - at.z);
      if (d < bestD) [best, bestD] = [{ kind: 'vertex', id }, d];
    });
    if (best) return best;
    bestD = 0.4;
    this.edgeSeg.forEach((s, id) => {
      const d = Math.hypot(s.mid.x - at.x, s.mid.z - at.z);
      if (d < bestD) [best, bestD] = [{ kind: 'edge', id }, d];
    });
    return best;
  }

  private click(p: Pt) {
    if (this.onFisher(p)) {
      if (++this.fisherClicks % 5 === 0) this.sea!.fisherSays('egg');
      return;
    }
    const o = this.pick(p);
    if (!o) {
      if (this.handlers.onMiss) {
        const spot = this.nearestSpot(p);
        if (spot) {
          this.handlers.onMiss(spot);
          return;
        }
      }
      if (this.handlers.onTile) {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(this.ndc(p), this.camera);
        const hit = ray.intersectObjects(this.tiles, false)[0];
        if (hit) this.handlers.onTile((hit.object.userData as { id: number }).id);
      }
      return;
    }
    const { kind, id } = o.userData as { kind: string; id: number };
    if (kind === 'vertex') this.handlers.onVertex?.(id);
    else if (kind === 'edge') this.handlers.onEdge?.(id);
    else if (kind === 'victim') this.handlers.onVictim?.(id);
    else if (kind === 'hex' && this.hexTargets.has(id)) this.handlers.onHex?.(id);
  }

  // ------------------------------------------------------------ frame loop

  resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    // Main menu: draw the island right of centre, clear of the menu on wide screens.
    if (this.attract && w > 820) this.camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else if (!this.attract) {
      // In a game the top band holds the banners, status and tip, the bottom band your cards and the actions:
      // centre the island in the space between them.
      // On a phone the tool rail covers a strip on the left too (owner's screenshots 2026-12-03): shift right by half.
      const z = uiSize.zoom;
      this.camera.setViewOffset(
        w,
        h,
        (-z * hudLeft(h, w)) / 2,
        (-z * (hudTop(h, w) - hudBottom(h, w))) / 2,
        w,
        h,
      );
    } else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.placeCamera();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    // "Reduce motion" (system setting): the sea, boats, windmills and camera hold still, pieces appear in place.
    const calm = calmMotion();
    const wall = performance.now();
    const gap = frameGap({
      sinceInputMs: wall - this.lastInput,
      busy: this.anims.length > 0 || this.dice3d.rolling || this.glow !== null,
      touch: this.touch,
      calm,
    });
    if (!shouldDraw(wall, this.lastDraw, gap)) return;
    this.lastDraw = wall;
    this.clock.update();
    const t = calm ? 0 : this.clock.getElapsed();
    const now = calm ? Infinity : performance.now();
    this.water?.tick(t);
    this.sea?.tick(t);
    if (this.attract) {
      this.yaw = t * 0.035;
      this.placeCamera();
    }
    if (this.wind) tickWind(this.wind, t, calm);
    // windmill sails turn with the wind: faster in the gusts
    this.sailAngle += Math.max(0, t - this.lastT) * sailSpeed(t);
    this.lastT = t;
    for (const s of this.spinners) s.rotation.z = this.sailAngle;
    for (const s of this.signs)
      s.rotation.y = Math.atan2(this.camera.position.x - s.position.x, this.camera.position.z - s.position.z);
    // Lean sign faces back toward the camera so they read from above as well as from the side.
    const elevation = Math.PI / 2 - this.pitch;
    for (const s of this.signs) (s.userData.head as THREE.Object3D).rotation.x = -elevation * 0.8;
    // Numbers and harbour signs grow as you zoom out so they stay readable (owner 2026-11-30); tokens lift a
    // little as they grow so scenery never pokes through them.
    const zk = THREE.MathUtils.clamp(0.66 + this.dist * 0.04, 1, 1.35);
    for (const tk of this.tokens) {
      // the token grows taller rather than floating, so it still sits on the tile
      const lift = (zk - 1) * 0.1;
      tk.scale.set(zk, 1 + lift / 0.045, zk);
      tk.position.y = (tk.userData.y as number) + lift / 2;
    }
    const sk = THREE.MathUtils.clamp(0.5 + this.dist * 0.07, 1, 1.9);
    for (const s of this.signs) s.scale.setScalar(sk);
    const pulse = calm ? 1.08 : 1 + Math.sin(t * 5.5) * 0.12;
    for (const p of this.pulsing) p.scale.setScalar(pulse * ((p.userData.base as number | undefined) ?? 1));

    this.dice3d.tick(performance.now());
    this.anims = this.anims.filter((a) => {
      const k = Math.min(1, (now - a.start) / a.ms);
      if (a.hop) {
        a.obj.position.lerpVectors(a.from, a.to, k);
        a.obj.position.y += Math.sin(k * Math.PI) * 0.6;
      } else {
        // fall with a little bounce, then a squash on landing
        const e = k < 0.7 ? (k / 0.7) ** 2 : 1 - Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.08;
        a.obj.position.lerpVectors(a.from, a.to, Math.min(1, e));
        const squash = k > 0.7 ? 1 - Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.15 : 1;
        const b = a.base ?? 1;
        a.obj.scale.set(b / Math.sqrt(squash), b * squash, b / Math.sqrt(squash));
      }
      if (k >= 1) {
        a.obj.position.copy(a.to);
        if (!a.hop) a.obj.scale.setScalar(a.base ?? 1);
      }
      return k < 1;
    });

    if (this.glow) {
      // a brightness fade, not motion: kept. Every tile is set, so a glow cut short by the next roll can't leave
      // a tile lit (D254).
      const { levels, done } = glowLevels(this.glow, performance.now(), this.tileTops.length);
      this.tileTops.forEach((m, i) => {
        m.emissive.set(THEME.world.pick);
        m.emissiveIntensity = levels[i] ?? 0;
      });
      if (done) this.glow = null;
    }
    this.renderer.render(this.scene, this.camera);
  };

  private clearGroup(g: THREE.Group, dispose = true) {
    for (const child of [...g.children]) {
      g.remove(child);
      if (dispose) {
        child.traverse((o) => {
          if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
      }
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove'] as const)
      window.removeEventListener(ev, this.onInput);
    this.offZoom();
    this.clearGroup(this.world);
    this.clearGroup(this.piecesG);
    this.clearGroup(this.targetsG);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Screen pixels at the top of the game screen taken by the banners and status line (kept clear of the island). */

export function hudTop(h: number, w = 1280): number {
  if (h <= 520) return Math.min(110, h * 0.28); // phone held sideways: banners, status and a one-line tip
  if (w <= 700) return Math.min(160, h * 0.24); // phone: banners, status, costs tab, one-line tip
  return Math.min(175, h * 0.22);
}

/**
 * Screen pixels on the left taken by the tool rail. None now: on wider screens the rail floats over the sea, and an
 * upright phone folds it to two small buttons above the island (D231), which used to cost the island 62px of width.
 */
export function hudLeft(_h: number, _w = 1280): number {
  return 0;
}

/** Screen pixels at the bottom taken by your cards, the dice and the action bar (kept clear of the island). */
export function hudBottom(h: number, w = 1280): number {
  if (h <= 520) return Math.min(70, h * 0.18);
  if (w <= 700) return Math.min(150, h * 0.22);
  return Math.min(125, h * 0.16);
}

/** What makes two boards the same island: the tiles and the ports (the topology follows from the tiles). */
export function boardKey(b: BoardData): string {
  return JSON.stringify([b.hexes, b.ports]);
}
