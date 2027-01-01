import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Book, Lang } from './data';
import { aim, contactShadow, createRenderer, ease, light, makeBook, modelOf, still } from './model';
import { free } from './shelfScene';

const H = 330, REST = -1.02;

/** The chosen book on its own. It arrives spine-first and turns; drag to look at any side. */
export function BookView({ book, lang, width }: { book: Book; lang: Lang; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const at = useRef<number | null>(null); // where it was facing, so a language change doesn't replay the entrance
  useEffect(() => {
    const el = ref.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = createRenderer(el); } catch { return; }
    renderer.setSize(width, H, false);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), m = modelOf(book), scale = 248 / m.h;
    light(scene, width, 250, 250);
    aim(camera, { x: width / 2, y: 290, z: 950 }, width, 0, H - 44, 44);

    let frame = 0, last = 0, turn = at.current ?? (still() ? REST : 0.1), to = at.current ?? REST, gone = false, model: Awaited<ReturnType<typeof makeBook>> | undefined;
    const shadow = contactShadow(m.t * scale, m.w * scale, 0.55);
    const tick = (now: number) => {
      turn = ease(turn, to, still() ? 1000 : 4.2, Math.min(0.05, (now - last) / 1000));
      last = now;
      model!.group.rotation.y = shadow.rotation.z = turn;
      renderer.render(scene, camera);
      frame = Math.abs(turn - to) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!frame && model) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    makeBook(book, scale, lang).then(made => {
      if (gone) return free(made.group);
      model = made;
      model.group.position.set(width / 2, 0, -40);
      shadow.position.set(width / 2, 0.3, -40);
      scene.add(model.group, shadow);
      wake();
    }, () => { /* the cover didn't load; the text is still there */ });

    let from: number | null = null;
    const down = (e: PointerEvent) => { from = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (from === null) return; to += (e.clientX - from) * 0.011; from = e.clientX; wake(); };
    const up = () => { from = null; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => {
      gone = true;
      if (model) at.current = to;
      cancelAnimationFrame(frame);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      free(scene);
      renderer.dispose();
    };
  }, [book, lang, width]);
  return <canvas className="view" ref={ref} style={{ width, height: H }} aria-hidden="true" />;
}
