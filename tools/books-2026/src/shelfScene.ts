import * as THREE from 'three';
import type { Book, Lang } from './data';
import { aim, contactShadow, createRenderer, ease, light, makeBook, spineTexture, still } from './model';

export const ABOVE = 44; // space over each shelf for a pulled-out book
export const BELOW = 92; // and under it for the floor and month names
export interface Placed { book: Book; x: number; w: number; h: number; t: number }
export interface Row { books: Placed[] }

interface Item extends Placed {
  group: THREE.Group; spineFace: THREE.MeshStandardMaterial; shadow: THREE.Mesh; row: number; jitter: number; back: number;
  pull: number; turn: number; x0: number; shift: number;
}

/** Every shelf in one canvas. Each has its own scene and an eye centred on it, so all of them read the same way. */
export class ShelfScene {
  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera();
  private scenes: THREE.Scene[] = [];
  private items: Item[] = [];
  private width = 0; private side = 0; private rowH = 0;
  private hover: string | null = null; private open: string | null = null;
  private look = 0; private lookTo = 0;
  private frame = 0; private last = 0; private build = 0;
  private lang: Lang = 'en';

  constructor(canvas: HTMLCanvasElement) { this.renderer = createRenderer(canvas); }

  async layout(rows: Row[], width: number, side: number, rowH: number, scale: number) {
    const build = ++this.build, lang = this.lang;
    const made = await Promise.all(rows.flatMap((r, row) => r.books.map(async p => ({ p, row, model: await makeBook(p.book, scale, lang) }))));
    if (build !== this.build) return made.forEach(m => free(m.model.group));
    this.clear();
    this.width = width; this.side = side; this.rowH = rowH;
    this.scenes = rows.map(() => { const s = new THREE.Scene(); light(s, width, rowH, rowH); return s; });
    this.items = made.map(({ p, row, model }, i) => {
      const shadow = contactShadow(model.t, model.w, 0.5);
      this.scenes[row].add(model.group, shadow);
      const n = Math.sin((i + 1) * 78.233) * 43758.5453 % 1; // steady small irregularity, so the row doesn't look machine-set
      return { ...p, ...model, row, shadow, jitter: n * 0.008, back: Math.abs(n) * 5, pull: 0, turn: 0, x0: p.x + p.t / 2, shift: 0 };
    });
    this.renderer.setSize(width + side * 2, rows.length * (ABOVE + rowH + BELOW), false);
    if (still()) this.settle();
    this.wake();
    if (lang !== this.lang) await this.relabel(this.lang);
  }

  /** Swaps the lettering on the spines without touching the books. */
  async relabel(lang: Lang) {
    this.lang = lang;
    const build = this.build, items = this.items;
    const art = await Promise.all(items.map(i => spineTexture(i.book, lang)));
    if (build !== this.build || lang !== this.lang || items !== this.items) return art.forEach(t => t.dispose());
    items.forEach((i, n) => { i.spineFace.map!.dispose(); i.spineFace.map = art[n]; });
    this.wake();
  }

  set(hover: string | null, open: string | null) { this.hover = hover; this.open = open; if (still()) this.settle(); this.wake(); }
  /** -1 to 1 across the shelf: leaning to look around the books. */
  lean(x: number) { if (!still()) { this.lookTo = x; this.wake(); } }
  dispose() { this.build++; cancelAnimationFrame(this.frame); this.clear(); this.renderer.dispose(); }

  private clear() {
    this.scenes.forEach(s => { free(s); s.traverse(o => { if (o instanceof THREE.DirectionalLight) o.dispose(); }); });
    this.scenes = []; this.items = [];
  }
  private goal(i: Item) {
    if (i.book.id === this.open) {
      const half = i.w / 2 + 6;
      return { pull: i.w * 0.5 + i.t / 2 + 34, turn: 1, shift: Math.min(this.width - half, Math.max(half, i.x0)) - i.x0 };
    }
    return { pull: i.book.id === this.hover ? 46 : 0, turn: 0, shift: 0 };
  }
  private settle() { this.items.forEach(i => Object.assign(i, this.goal(i))); }
  private wake() { if (!this.frame && this.items.length) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } }

  private tick = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    let moving = Math.abs(this.look - this.lookTo) > 0.002;
    this.look = moving ? ease(this.look, this.lookTo, 5, dt) : this.lookTo;
    for (const i of this.items) {
      const g = this.goal(i), clear = i.w * 0.5;
      // Out first, then turn; back the other way. The book never cuts through its neighbours.
      const turnTo = g.turn && i.pull > clear * 0.75 ? 1 : 0;
      const pullTo = !g.turn && i.turn > 0.12 ? i.pull : g.pull;
      moving ||= Math.abs(i.pull - g.pull) > 0.1 || Math.abs(i.turn - g.turn) > 0.002;
      i.pull = ease(i.pull, pullTo, 8, dt);
      i.turn = ease(i.turn, turnTo, 6.5, dt);
      i.shift = ease(i.shift, g.shift, 6.5, dt);
      if (!moving) { i.pull = g.pull; i.turn = g.turn; i.shift = g.shift; }
    }
    this.draw();
    this.frame = moving ? requestAnimationFrame(this.tick) : 0;
  };

  private draw() {
    for (const i of this.items) {
      const lift = Math.min(1, i.pull / 46) * 3;
      i.group.position.set(i.x0 + i.shift, lift, -i.w / 2 - i.back + i.pull);
      i.group.rotation.y = i.jitter * (1 - i.turn) - i.turn * 1.33;
      i.shadow.position.x = i.group.position.x;
      i.shadow.position.z = i.group.position.z;
      i.shadow.rotation.z = i.group.rotation.y;
    }
    const pitch = ABOVE + this.rowH + BELOW, total = pitch * this.scenes.length;
    const eye = { x: this.width / 2 + this.look * 150, y: this.rowH * 1.05, z: this.rowH * 3.1 };
    aim(this.camera, eye, this.width, this.side, this.rowH + ABOVE, BELOW);
    this.renderer.setScissorTest(true);
    this.scenes.forEach((scene, n) => {
      const y = total - (n + 1) * pitch;
      this.renderer.setViewport(0, y, this.width + this.side * 2, pitch);
      this.renderer.setScissor(0, y, this.width + this.side * 2, pitch);
      this.renderer.render(scene, this.camera);
    });
  }
}

export function free(root: THREE.Object3D) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as (THREE.Material & { map?: THREE.Texture<{ height: number }> | null })[]) {
      if (m.map && m.map.image.height > 64) m.map.dispose(); // page, cloth and contact textures are shared
      m.dispose();
    }
  });
}
