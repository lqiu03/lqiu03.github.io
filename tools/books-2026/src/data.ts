import raw from './data/books.json';

export type Lang = 'en' | 'zh';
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
const day = (iso: string) => new Date(`${iso}T12:00:00`);
export const formatDate = (iso: string) => day(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const monthName = (m: number) => new Date(2026, m, 1).toLocaleDateString('en-US', { month: 'short' });

export const coverUrl = (b: Book) => import.meta.env.BASE_URL + b.cover;
export const spineUrl = (b: Book, lang: Lang) => `${import.meta.env.BASE_URL}spines/${b.id}${lang === 'en' && b.title_en_status !== 'original' ? '-en' : ''}.webp`;

export const scriptOf = (s: string): Lang => (/\p{Script=Han}/u.test(s) ? 'zh' : 'en');
/** The edition's own title, or the English one. Books with no English edition keep their title. */
export function titleOf(b: Book, lang: Lang) {
  if (lang === 'en' && b.title_en) return b.title_en;
  return b.title_zh.replace(/\s*[:：]\s*/, scriptOf(b.title_zh) === 'zh' ? '：' : ': ');
}
/** Drops Douban's nationality tag ("[德] 歌德") for display; the data keeps it. */
export const authorOf = (b: Book, lang: Lang) =>
  lang === 'en' ? b.author_en : b.author_zh.replace(/[[(【][^\])】]*[\])】]\s*(?=\S)/g, '').split('、')[0].replace(/ 著$/, '');
