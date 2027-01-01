import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { authorOf, books, coverUrl, englishOf, formatDate, formatDay, label, monthName, months, scriptOf, stats, titleOf, type Book } from './data';
import { Panel } from './Panel';
import { Shelf } from './Shelf';

const PANEL = 460;
const GUTTER = 32;

/** `embedded` is the version inside the Reading section of the home page. */
export function App({ embedded }: { embedded: boolean }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [vw, setVw] = useState(document.documentElement.clientWidth); // without the scrollbar
  const [column, setColumn] = useState({ left: 0, width: 0 });
  const [shift, setShift] = useState(0);
  const columnRef = useRef<HTMLDivElement>(null);
  const opener = useRef<{ id: string; from: string } | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const c = columnRef.current!.getBoundingClientRect(), width = Math.floor(c.width);
      setVw(document.documentElement.clientWidth);
      setColumn(v => (c.left === v.left && width === v.width ? v : { left: c.left, width }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(columnRef.current!);
    addEventListener('resize', update);
    return () => { observer.disconnect(); removeEventListener('resize', update); };
  }, []);

  // Slide the shelf left just far enough that the panel doesn't cover the chosen book.
  useLayoutEffect(() => {
    if (!openId || vw <= PANEL + 240) return setShift(0);
    const hit = columnRef.current!.querySelector<HTMLElement>(`.hit[data-id="${openId}"]`);
    if (hit) setShift(Math.max(0, column.left + hit.offsetLeft + hit.offsetWidth + GUTTER - (vw - PANEL)));
  }, [openId, vw, column]);

  const close = useCallback(() => setOpenId(null), []);
  const toggle = (from: string) => (b: Book) => {
    if (b.id === openId) return close();
    opener.current = { id: b.id, from };
    setOpenId(b.id);
  };
  const step = useCallback((by: 1 | -1) => setOpenId(id => books[books.findIndex(b => b.id === id) + by]?.id ?? id), []);

  useEffect(() => {
    if (!openId) {
      const o = opener.current;
      if (o) document.querySelector<HTMLElement>(`[data-from="${o.from}"][data-id="${o.id}"]`)?.focus({ preventScroll: true });
      opener.current = null;
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [openId, close, step]);

  const phone = vw <= 640;
  const open = books.find(b => b.id === openId) ?? null;
  const [H1, H2, H3] = embedded ? (['h3', 'h4', 'h5'] as const) : (['h1', 'h2', 'h3'] as const);
  const Main = embedded ? 'div' : 'main';
  const list = months.map((items, m) => items.length > 0 && (
    <div key={m}>
      <H3 className="list-month">{monthName(m, 'long')}</H3>
      {items.map(b => (
        <button type="button" className="row" key={b.id} data-id={b.id} data-from="list" aria-pressed={b.id === openId}
          aria-label={`${label(b)}, finished ${formatDate(b.finish_date)}`} onClick={() => toggle('list')(b)}>
          <span className="muted">{formatDay(b.finish_date)}</span>
          <img src={coverUrl(b)} alt="" width={36} height={50} loading="lazy" />
          <span className="names">
            <span><span lang={scriptOf(titleOf(b))}>{titleOf(b)}</span>, <span lang={scriptOf(authorOf(b))}>{authorOf(b)}</span></span>
            {englishOf(b) && <span className="muted">{englishOf(b)}</span>}
          </span>
          <span>{b.rating} / 5</span>
        </button>
      ))}
    </div>
  ));

  return (
    <div className={`b26 page${embedded ? ' embedded' : ''}`}>
      <div className="column" ref={columnRef}>
        <div className="shifter" style={{ transform: shift ? `translateX(${-shift}px)` : undefined }}>
          <H1 className="name">2026 in Books</H1>
          <Main>
            {column.width > 0 && <Shelf width={column.width} phone={phone} openId={openId} onToggle={toggle('shelf')} />}
            <dl className="stats">
              <div><dt>Books</dt><dd>{stats.count}</dd></div>
              <div><dt>Pages{stats.uncounted > 0 && `, ${stats.uncounted} books not counted`}</dt><dd>{stats.pages.toLocaleString('en-US')}</dd></div>
              <div><dt>Pages in the longest, <span lang={scriptOf(titleOf(stats.longest))}>{titleOf(stats.longest)}</span></dt><dd>{stats.longest.pages}</dd></div>
              <div><dt>Finished in {monthName(stats.busiest, 'long')}, the busiest month</dt><dd>{months[stats.busiest].length}</dd></div>
            </dl>
            {embedded
              ? <details className="list"><summary>By finish date</summary>{list}</details>
              : <section className="list"><H2 className="list-title">By finish date</H2>{list}</section>}
          </Main>
        </div>
      </div>
      <Panel book={open} heading={embedded ? 'h4' : 'h2'} width={Math.min(PANEL - 66, vw - 40)} onStep={step} onClose={close} />
    </div>
  );
}
