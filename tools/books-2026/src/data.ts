import raw from './data/books.json';

export interface Book {
  id: string;
  title_zh: string;
  author_zh: string;
  title_en: string | null;
  author_en: string;
  title_en_status: 'original' | 'translated' | 'missing';
  finish_date: string;
  start_date: string | null;
  pages: number | null;
  rating: number;
  review: string | null;
  review_lang: 'en' | 'zh' | null;
  cover: string;
  douban: string;
}

// The source is newest first; reverse before the (stable) sort so same-day books keep the order they were logged.
export const books = (raw as Book[]).slice().reverse().sort((a, b) => a.finish_date.localeCompare(b.finish_date));
export const months = Array.from({ length: 12 }, (_, m) => books.filter(b => Number(b.finish_date.slice(5, 7)) === m + 1));

const day = (iso: string) => new Date(`${iso}T12:00:00`);
export const formatDate = (iso: string) => day(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const formatDay = (iso: string) => day(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const monthName = (m: number, style: 'short' | 'long') => new Date(2026, m, 1).toLocaleDateString('en-US', { month: style });

export const coverUrl = (b: Book) => import.meta.env.BASE_URL + b.cover;
export const spineUrl = (b: Book) => `${import.meta.env.BASE_URL}spines/${b.id}.webp`;

export const scriptOf = (s: string) => (/\p{Script=Han}/u.test(s) ? 'zh' : 'en');
/** The title as printed on the edition that was read. */
export const titleOf = (b: Book) => b.title_zh.replace(/\s*[:：]\s*/, scriptOf(b.title_zh) === 'zh' ? '：' : ': ');
/** Drops Douban's nationality tag ("[德] 歌德") for display; the data keeps it. */
export const authorOf = (b: Book) => b.author_zh.replace(/[[(【][^\])】]*[\])】]\s*(?=\S)/g, '').split('、')[0].replace(/ 著$/, '');
/** What an English reader needs: "Demons, Fyodor Dostoevsky". Null when the edition is already in English. */
export const englishOf = (b: Book) => (b.title_en_status === 'original' ? null : [b.title_en, b.author_en].filter(Boolean).join(', '));
export const label = (b: Book) => (b.title_en && b.title_en_status === 'translated' ? `${titleOf(b)} (${b.title_en})` : titleOf(b));

export const stats = {
  count: books.length,
  pages: books.reduce((n, b) => n + (b.pages ?? 0), 0),
  uncounted: books.filter(b => !b.pages).length,
  longest: books.reduce((a, b) => ((b.pages ?? 0) > (a.pages ?? 0) ? b : a)),
  busiest: months.reduce((best, m, i) => (m.length > months[best].length ? i : best), 0),
};
