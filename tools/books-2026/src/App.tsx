import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { books, type Book, type Lang } from './data';
import { Panel } from './Panel';
import { Shelf } from './Shelf';

const PANEL = 460;
const GUTTER = 32;
const KEY = 'books2026.lang';
const savedLang = (): Lang => {
  try { return localStorage.getItem(KEY) === 'zh' ? 'zh' : 'en'; } catch { return 'en'; }
};

/** `embedded` is the version inside the Reading section of the home page. */
export function App({ embedded }: { embedded: boolean }) {
  const [lang, setLang] = useState(savedLang);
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
  const choose = (next: Lang) => {
    setLang(next);
    try { localStorage.setItem(KEY, next); } catch { /* private window: the choice just isn't kept */ }
  };
  const langs = (
    <div className="langs" role="group" aria-label="Language of titles and authors">
      <button type="button" aria-pressed={lang === 'en'} aria-label="English" onClick={() => choose('en')}>EN</button>
      <button type="button" aria-pressed={lang === 'zh'} aria-label="中文" lang="zh" onClick={() => choose('zh')}>中</button>
    </div>
  );
  const H1 = embedded ? 'h3' : 'h1';
  const Main = embedded ? 'div' : 'main';
  return (
    <div className={`b26 page${embedded ? ' embedded' : ''}`}>
      <div className="column" ref={columnRef}>
        <div className="shifter" style={{ transform: shift ? `translateX(${-shift}px)` : undefined }}>
          <div className="top"><H1 className="name">2026 in Books</H1>{langs}</div>
          <Main>
            {column.width > 0 && <Shelf lang={lang} width={column.width} phone={phone} openId={openId} onToggle={toggle} />}
          </Main>
        </div>
      </div>
      <Panel book={open} lang={lang} toggle={langs} heading={embedded ? 'h4' : 'h2'} width={Math.min(PANEL - 66, vw - 40)} onStep={step} onClose={close} />
    </div>
  );
}
