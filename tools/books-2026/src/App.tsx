import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { books, type Book } from './data';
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
  const opener = useRef<string | null>(null);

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
  const toggle = (b: Book) => {
    if (b.id === openId) return close();
    opener.current = b.id;
    setOpenId(b.id);
  };
  const step = useCallback((by: 1 | -1) => setOpenId(id => books[books.findIndex(b => b.id === id) + by]?.id ?? id), []);

  useEffect(() => {
    if (!openId) {
      if (opener.current) document.querySelector<HTMLElement>(`.hit[data-id="${opener.current}"]`)?.focus({ preventScroll: true });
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
  const H1 = embedded ? 'h3' : 'h1';
  const Main = embedded ? 'div' : 'main';
  return (
    <div className={`b26 page${embedded ? ' embedded' : ''}`}>
      <div className="column" ref={columnRef}>
        <div className="shifter" style={{ transform: shift ? `translateX(${-shift}px)` : undefined }}>
          <H1 className="name">2026 in Books</H1>
          <Main>
            {column.width > 0 && <Shelf width={column.width} phone={phone} openId={openId} onToggle={toggle} />}
          </Main>
        </div>
      </div>
      <Panel book={open} heading={embedded ? 'h4' : 'h2'} width={Math.min(PANEL - 66, vw - 40)} onStep={step} onClose={close} />
    </div>
  );
}
