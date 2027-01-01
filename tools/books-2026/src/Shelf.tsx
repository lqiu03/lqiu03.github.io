import { useEffect, useMemo, useRef, useState } from 'react';
import { books, formatDate, monthName, titleOf, type Book, type Lang } from './data';
import { modelOf } from './model';
import { ABOVE, BELOW, ShelfScene, type Row } from './shelfScene';

const MONTH_GAP = 20;

/** Fills shelves left to right like a real bookcase. Chooses a scale that leaves no half-empty shelf. */
function arrange(width: number, phone: boolean) {
  const want = phone ? 1.08 : width > 900 ? 1.5 : 1.38; // px per mm
  const month = (b: Book) => Number(b.finish_date.slice(5, 7)) - 1;
  const mm = books.reduce((n, b) => n + modelOf(b).t, 0);
  const gaps = MONTH_GAP * (new Set(books.map(month)).size - 1);
  const count = Math.max(1, Math.round((mm * want + gaps) / (width * 0.95)));
  const pack = (scale: number, limit: number) => {
    const rows: (Row & { end: number; months: { m: number; x: number }[] })[] = [];
    let last = -1;
    for (const book of books) {
      const d = modelOf(book), t = d.t * scale, m = month(book);
      let row = rows.at(-1), x = row ? row.end + (m !== last ? MONTH_GAP : 1.4) : 0;
      if (!row || x + t > limit) { row = { books: [], end: 0, months: [] }; rows.push(row); x = 0; }
      if (m !== last) row.months.push({ m, x });
      row.books.push({ book, x, t, w: d.w * scale, h: d.h * scale });
      row.end = x + t;
      last = m;
    }
    return rows;
  };
  let lo = want * 0.6, hi = want * 1.4; // the largest scale that still fits in that many shelves
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (pack(mid, width).length <= count) lo = mid; else hi = mid; }
  return { rows: pack(lo, width), scale: lo, rowH: Math.ceil(Math.max(...books.map(b => modelOf(b).h)) * lo) };
}

export function Shelf({ lang, width, phone, openId, onToggle }: { lang: Lang; width: number; phone: boolean; openId: string | null; onToggle: (b: Book) => void }) {
  const { rows, scale, rowH } = useMemo(() => arrange(width, phone), [width, phone]);
  const side = phone ? 18 : 90; // canvas beyond the column, so shadows aren't cut off
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ShelfScene | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try { scene.current = new ShelfScene(canvas.current!); } catch { setFailed(true); } // no WebGL
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.relabel(lang).catch(() => { /* keep the old lettering */ }); }, [lang]);
  useEffect(() => { scene.current?.layout(rows, width, side, rowH, scale).catch(() => setFailed(true)); }, [rows, width, side, rowH, scale]);
  useEffect(() => { scene.current?.set(hover, openId); }, [hover, openId]);

  const pitch = ABOVE + rowH + BELOW;
  if (failed) return <p className="muted">The 3D shelf couldn’t load in this browser.</p>;
  return (
    <section className="shelf" aria-label="Bookshelf" style={{ height: pitch * rows.length }}
      onPointerMove={e => { if (e.pointerType === 'mouse') { const r = e.currentTarget.getBoundingClientRect(); scene.current?.lean(((e.clientX - r.left) / r.width) * 2 - 1); } }}
      onPointerLeave={() => scene.current?.lean(0)}>
      <canvas ref={canvas} style={{ left: -side, width: width + side * 2 }} aria-hidden="true" />
      {rows.map((row, n) => (
        <div key={n} style={{ position: 'absolute', top: n * pitch + ABOVE, left: 0, width, height: rowH }}>
          {row.books.map(({ book, x, t, w, h }) => {
            const open = book.id === openId;
            const left = open ? Math.min(width - w - 6, Math.max(6, x + t / 2 - w / 2)) : x; // the turned cover is the target once it's out
            return (
              <button key={book.id} type="button" className="hit" data-id={book.id} aria-pressed={open}
                aria-label={`${titleOf(book, lang)}, finished ${formatDate(book.finish_date)}`}
                style={{ left, width: open ? w : t, height: h, zIndex: open ? 1 : undefined }}
                onPointerEnter={e => e.pointerType === 'mouse' && setHover(book.id)} onPointerLeave={() => setHover(null)}
                onFocus={e => e.currentTarget.matches(':focus-visible') && setHover(book.id)} onBlur={() => setHover(null)}
                onClick={() => onToggle(book)} />
            );
          })}
          {row.months.map(({ m, x }) => <span className="label" key={m} style={{ left: x }} aria-hidden="true">{monthName(m)}</span>)}
        </div>
      ))}
    </section>
  );
}
