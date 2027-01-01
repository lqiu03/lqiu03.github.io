import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookView } from './BookView';
import { authorOf, books, englishOf, formatDate, scriptOf, titleOf, type Book } from './data';

export function Panel({ book, heading: H, width, onStep, onClose }: {
  book: Book | null; heading: 'h2' | 'h4'; width: number; onStep: (by: 1 | -1) => void; onClose: () => void;
}) {
  // Keep the last book on the page while the panel slides out.
  const [shown, setShown] = useState(book);
  if (book && book !== shown) setShown(book);

  const ref = useRef<HTMLElement>(null);
  const open = book !== null;
  useEffect(() => { if (open) ref.current!.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { ref.current!.scrollTop = 0; }, [book]);

  const index = shown ? books.indexOf(shown) : 0;
  const english = shown && englishOf(shown);
  // On <body>, so nothing on the host page (transforms, overflow) can move or clip it.
  return createPortal(
    <div className="b26"><aside className={`panel${open ? ' open' : ''}`} ref={ref} tabIndex={-1} inert={!open} aria-label="Book details">
      {shown && <>
        <div className="bar">
          <button type="button" disabled={index === 0} onClick={() => onStep(-1)}>Prev</button>
          <button type="button" disabled={index === books.length - 1} onClick={() => onStep(1)}>Next</button>
          <span className="count">{index + 1} / {books.length}</span>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        <BookView key={shown.id} book={shown} width={width} />
        <H className="title" lang={scriptOf(titleOf(shown))}>{titleOf(shown)}</H>
        <p lang={scriptOf(authorOf(shown))}>{authorOf(shown)}</p>
        {english && <p className="muted">{english}</p>}
        <dl>
          <div><dt>Finished</dt><dd>{formatDate(shown.finish_date)}</dd></div>
          <div><dt>Pages</dt><dd>{shown.pages ?? 'Not listed'}</dd></div>
          <div><dt>Rating</dt><dd>{shown.rating} / 5</dd></div>
        </dl>
        {shown.review
          ? <p className="review" lang={shown.review_lang!}>{shown.review}</p>
          : <p className="review muted">No review written</p>}
        <a href={shown.douban} target="_blank" rel="noreferrer">Douban ↗</a>
      </>}
    </aside></div>,
    document.body,
  );
}
