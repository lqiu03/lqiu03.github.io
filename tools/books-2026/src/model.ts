import * as THREE from 'three';
import models from './data/models.json';
import { coverUrl, spineUrl, type Book, type Lang } from './data';

export interface Model { h: number; w: number; t: number; bg: string; hard: boolean; crop: number[] | null }
/** Size in mm, cloth colour and binding of every book. */
export const modelOf = (b: Book) => (models as unknown as Record<string, Model>)[b.id];

const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error(`Could not load ${src}`));
  img.src = src;
});
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
};
const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Spine art, darkened a little where it rolls into the joints. */
export async function spineTexture(b: Book, lang: Lang) {
  const img = await loadImage(spineUrl(b, lang));
  const [c, g] = canvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  const shade = g.createLinearGradient(0, 0, c.width, 0);
  shade.addColorStop(0, 'rgba(0,0,0,.2)'); shade.addColorStop(0.1, 'rgba(0,0,0,.03)'); shade.addColorStop(0.35, 'rgba(255,255,255,.05)');
  shade.addColorStop(0.9, 'rgba(0,0,0,.03)'); shade.addColorStop(1, 'rgba(0,0,0,.24)');
  g.fillStyle = shade;
  g.fillRect(0, 0, c.width, c.height);
  return texture(c);
}

/** Front cover, with the groove where a hardcover hinges or a paperback creases. */
function coverTexture(img: HTMLImageElement, m: Model) {
  const H = 640, [c, g] = canvas(Math.round(H * m.w / m.h), H);
  const [x, y, w, h] = m.crop ?? [0, 0, 1, 1];
  g.drawImage(img, x * img.width, y * img.height, w * img.width, h * img.height, 0, 0, c.width, H);
  const at = m.hard ? 22 : 12, groove = g.createLinearGradient(0, 0, at * 2, 0);
  groove.addColorStop(0, 'rgba(0,0,0,.12)'); groove.addColorStop(0.35, 'rgba(255,255,255,.12)');
  groove.addColorStop(0.5, `rgba(0,0,0,${m.hard ? 0.34 : 0.16})`); groove.addColorStop(0.62, 'rgba(255,255,255,.14)'); groove.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = groove;
  g.fillRect(0, 0, at * 2, H);
  return texture(c);
}

let pages: THREE.Texture | undefined;
function pageTexture() {
  if (pages) return pages;
  const [c, g] = canvas(128, 8);
  g.fillStyle = '#efe8d8';
  g.fillRect(0, 0, 128, 8);
  for (let x = 0; x < 128; x++) {
    g.fillStyle = `rgba(96,78,50,${(0.05 + 0.2 * Math.abs(Math.sin(x * 12.9898) * 43758.5453 % 1)).toFixed(3)})`;
    g.fillRect(x, 0, 1, 8);
  }
  return (pages = texture(c));
}
let cloth: THREE.Texture | undefined;
function clothBump() {
  if (cloth) return cloth;
  const [c, g] = canvas(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const v = 120 + 50 * Math.sin(x * Math.PI / 2) + 50 * Math.cos(y * Math.PI / 2);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, y, 1, 1);
  }
  cloth = new THREE.CanvasTexture(c);
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  cloth.repeat.set(5, 40);
  return cloth;
}
let blob: THREE.Texture | undefined;
function contactTexture() {
  if (blob) return blob;
  const [c, g] = canvas(64, 64);
  g.filter = 'blur(5px)';
  g.fillStyle = '#000';
  g.fillRect(16, 16, 32, 32);
  return (blob = new THREE.CanvasTexture(c));
}

/**
 * One standing book, spine toward +z, front cover toward +x, origin at the middle of its footprint.
 * `s` is scene units per mm.
 */
export async function makeBook(b: Book, s: number, lang: Lang) {
  const m = modelOf(b);
  const [art, photo] = await Promise.all([spineTexture(b, lang), loadImage(coverUrl(b))]);
  const h = m.h * s, w = m.w * s, t = m.t * s;
  const board = Math.min(t * 0.12, (m.hard ? 2.6 : 0.5) * s);
  const roll = Math.min(t * (m.hard ? 0.24 : 0.16), (m.hard ? 7 : 2.4) * s); // how far the spine curves back at its edges
  const inset = (m.hard ? 3 : 0.4) * s;
  const group = new THREE.Group();
  const look = { roughness: m.hard ? 0.82 : 0.55, metalness: 0, bumpMap: m.hard ? clothBump() : null, bumpScale: 0.6 };
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Spine: a strip that is nearly flat in the middle and rolls back at both edges
  const N = 28, spine = new THREE.PlaneGeometry(t, h, N, 1), pos = spine.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs(pos.getX(i) / (t / 2));
    pos.setZ(i, w / 2 - roll * u ** (m.hard ? 2.6 : 6));
  }
  spine.computeVertexNormals();
  const spineFace = new THREE.MeshStandardMaterial({ ...look, map: art, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  add(spine, spineFace);

  // Boards. On a box's +x face the image runs toward -z, so its left edge meets the spine.
  const plain = new THREE.MeshStandardMaterial({ ...look, color: m.bg });
  const front = new THREE.MeshStandardMaterial({ ...look, bumpMap: null, map: coverTexture(photo, m) });
  const depth = w - roll;
  add(new THREE.BoxGeometry(board, h, depth), [front, plain, plain, plain, plain, plain]).position.set(t / 2 - board / 2, 0, -roll / 2);
  add(new THREE.BoxGeometry(board, h, depth), plain).position.set(-t / 2 + board / 2, 0, -roll / 2);

  // Page block
  const paper = new THREE.MeshStandardMaterial({ map: pageTexture(), roughness: 1 });
  const block = w - roll * 0.9 - inset;
  add(new THREE.BoxGeometry(t - board * 2, h - inset * 2, block), paper).position.set(0, 0, w / 2 - roll * 0.9 - block / 2);

  group.children.forEach(c => { c.position.y += h / 2; });
  return { group, spineFace, h, w, t };
}

/** Soft dark patch where a book meets the floor. */
export function contactShadow(t: number, w: number, strength: number) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(t * 2, w * 2),
    new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, opacity: strength, depthWrite: false, toneMapped: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.3;
  return mesh;
}

export function createRenderer(el: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0, 0);
  return renderer;
}

/** Window light from the upper left, soft fill, and a floor that only shows shadows. */
export function light(scene: THREE.Scene, width: number, height: number, depth: number) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#ddd5c7', 1.95));
  const sun = new THREE.DirectionalLight('#fff8ec', 2.1);
  sun.position.set(width / 2 - height * 1.1, height * 2.9, height * 2);
  sun.target.position.set(width / 2, 0, 0);
  sun.castShadow = true;
  const reach = Math.max(width * 0.62, height * 1.3);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: height * 1.6, bottom: -height * 1.2, near: 1, far: height * 8 });
  sun.shadow.mapSize.set(Math.min(4096, Math.ceil(reach * 4)), 1536);
  sun.shadow.radius = 11;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.8;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width * 3, depth * 8), new THREE.ShadowMaterial({ opacity: 0.13, color: '#2a2013' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = width / 2;
  floor.receiveShadow = true;
  scene.add(floor);
}

/**
 * Perspective whose z = 0 plane lands on exact CSS pixels: x from -side to width + side, y from -below to above.
 * Moving the eye shifts depth but never the spines, so HTML buttons stay lined up with them.
 */
export function aim(camera: THREE.PerspectiveCamera, eye: { x: number; y: number; z: number }, width: number, side: number, above: number, below: number) {
  const near = eye.z * 0.25, k = near / eye.z;
  camera.position.set(eye.x, eye.y, eye.z);
  camera.projectionMatrix.makePerspective((-side - eye.x) * k, (width + side - eye.x) * k, (above - eye.y) * k, (-below - eye.y) * k, near, eye.z * 4);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
