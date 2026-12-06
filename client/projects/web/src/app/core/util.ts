/* Small pure helpers shared by the web app */

export const esc = (s: unknown = '') =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "*word*" → <em>word</em>, escaped. */
export const inline = (s: string = '') => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');

/** Rich title → array of line HTML strings (one per newline). */
export const lines = (s: string = '') => String(s || '').split(/\n/).map((l) => l.trim()).filter(Boolean).map(inline);

/** Rich title as a single line (newlines → spaces). */
export const oneLine = (s: string = '') => inline(String(s || '').replace(/\s*\n\s*/g, ' '));

/** Plain text → paragraphs (blank line separated). */
export const paras = (s: string = '') => String(s || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

/** Width/height from filenames like "photo-1030x686-1.jpg". Uploads append the REAL processed size last
 *  ("old-wp-name-300x131-1-990f3e-1200x524.webp"), so the last WxH wins; -w480 variant suffixes are ignored. */
export function dims(url: string = '', fallback: [number, number] = [1200, 800]): [number, number] {
  const file = String(url).split(/[?#]/)[0].split('/').pop() || '';
  const all = [...file.matchAll(/(\d{2,5})x(\d{2,5})/g)];
  const m = all[all.length - 1];
  return m && +m[1] > 0 && +m[2] > 0 ? [+m[1], +m[2]] : fallback;
}

/** srcset for images processed by the admin uploader (/uploads/..-WxH.webp → -w480/-w960/-w1600/-w2400 variants). */
export function srcset(url: string = ''): string | null {
  if (!url.startsWith('/uploads/') || !url.endsWith('.webp')) return null;
  const [w] = dims(url, [0, 0]);
  if (!w) return null;
  const base = url.slice(0, -5);
  const parts = [480, 960, 1600, 2400].filter((x) => x < w).map((x) => `${base}-w${x}.webp ${x}w`);
  parts.push(`${url} ${w}w`);
  return parts.join(', ');
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export const fmtDate = (d: string) => {
  try { return new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return d; }
};

export const catPath: Record<string, string> = { wedding: 'wedding', 'pre-wedding': 'pre-wedding', commercial: 'commercial', kids: 'newborn-kids-maternity' };
