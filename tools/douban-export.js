// Export a Douban "读过" list as books-data.js.
//
// 1. Log in to Douban and open https://book.douban.com/mine?status=collect
// 2. Open the browser console (Cmd+Option+J in Chrome), paste this file, Enter.
// 3. It reads one page every 2 seconds, then downloads books-data.js.
// 4. Replace the books-data.js in this repo with it and check `git diff --stat`.
//
// Runs in your own logged-in tab and sends nothing anywhere else. If any page
// fails to load it stops without downloading, so a partial file can't slip in.
(async () => {
  const base = location.pathname.match(/^\/people\/[^/]+\//)?.[0];
  if (!base) throw new Error('Open your own 读过 page first (book.douban.com/people/<id>/collect).');

  const clean = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const books = new Map();
  let total = Infinity;

  for (let start = 0; start < total;) {
    const res = await fetch(`${base}collect?start=${start}&sort=time&rating=all&filter=all&mode=grid`);
    if (!res.ok) throw new Error(`Stopped at ${start}: HTTP ${res.status}. Nothing was downloaded.`);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');

    if (total === Infinity) {
      total = Number(clean(doc.querySelector('.subject-num')).match(/\/\s*(\d+)/)?.[1]
        || clean(doc.querySelector('#db-usr-profile h1, h1')).match(/\((\d+)\)/)?.[1]);
      if (!total) throw new Error('Could not read the total. Douban may be showing a captcha; reload and retry.');
    }

    const items = [...doc.querySelectorAll('.subject-item')];
    if (!items.length) throw new Error(`Stopped at ${start} of ${total}: empty page. Nothing was downloaded.`);

    for (const item of items) {
      const link = item.querySelector('h2 a');
      const rating = item.querySelector('[class^="rating"]')?.className.match(/rating(\d)/)?.[1];
      const note = clean(item.querySelector('.comment'));
      books.set(link.href, {
        title: clean(link),
        author: clean(item.querySelector('.pub')).split(' / ')[0],
        date: clean(item.querySelector('.date')).match(/\d{4}-\d{2}-\d{2}/)?.[0] || '',
        rating: rating ? Number(rating) : null,
        note,
        favorite: rating === '5',
        hasNote: note !== '',
        douban: link.href,
      });
    }

    start += items.length;
    console.log(`${Math.min(start, total)} / ${total}`);
    if (start < total) await sleep(2000);
  }

  if (books.size !== total) console.warn(`Douban says ${total} books, exported ${books.size}.`);
  const js = `window.BOOKS_DATA = ${JSON.stringify([...books.values()], null, 1)};\n`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }));
  a.download = 'books-data.js';
  a.click();
  console.log(`Done: ${books.size} books.`);
})();
