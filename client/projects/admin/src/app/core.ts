import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpEventType, HttpInterceptorFn } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, firstValueFrom, map, filter, tap } from 'rxjs';

/* ======================================================================
   Auth
   ====================================================================== */
const KEY = 'bb_admin_token';
@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly token = signal<string | null>(localStorage.getItem(KEY));
  readonly user = signal<any>(JSON.parse(localStorage.getItem(KEY + '_user') || 'null'));
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  async login(email: string, password: string) {
    const r = await firstValueFrom(this.http.post<any>('/api/admin/auth/login', { email, password }));
    localStorage.setItem(KEY, r.token); localStorage.setItem(KEY + '_user', JSON.stringify(r.user));
    this.token.set(r.token); this.user.set(r.user);
  }
  logout(expired = false) {
    localStorage.removeItem(KEY); localStorage.removeItem(KEY + '_user');
    this.token.set(null); this.user.set(null);
    this.router.navigate(['/login'], { queryParams: expired ? { expired: 1 } : {} });
  }
}
export const authGuard: CanActivateFn = () => (inject(Auth).token() ? true : inject(Router).parseUrl('/login'));

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const t = auth.token();
  const r = t && req.url.startsWith('/api/admin') ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : req;
  return next(r).pipe(tap({ error: (e: HttpErrorResponse) => { if (e.status === 401 && !req.url.endsWith('/auth/login')) auth.logout(true); } }));
};

/* ======================================================================
   Toasts
   ====================================================================== */
@Injectable({ providedIn: 'root' })
export class Toast {
  readonly items = signal<{ id: number; text: string; kind: 'ok' | 'err' }[]>([]);
  private n = 0;
  show(text: string, kind: 'ok' | 'err' = 'ok') {
    const id = ++this.n;
    this.items.update((l) => [...l, { id, text, kind }]);
    setTimeout(() => this.items.update((l) => l.filter((x) => x.id !== id)), kind === 'err' ? 6000 : 3200);
  }
  ok(t: string) { this.show(t, 'ok'); }
  err(e: any) { this.show(e?.error?.error || e?.message || 'Something went wrong', 'err'); }
}

/* ======================================================================
   API client
   ====================================================================== */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private http = inject(HttpClient);
  private base = '/api/admin';
  private schemaCache: Promise<any> | null = null;

  list<T = any>(col: string, params: Record<string, string> = {}) { return firstValueFrom(this.http.get<T[]>(`${this.base}/${col}`, { params })); }
  get<T = any>(col: string, id: string) { return firstValueFrom(this.http.get<T>(`${this.base}/${col}/${id}`)); }
  create<T = any>(col: string, body: any) { return firstValueFrom(this.http.post<T>(`${this.base}/${col}`, body)); }
  update<T = any>(col: string, id: string, body: any) { return firstValueFrom(this.http.put<T>(`${this.base}/${col}/${id}`, body)); }
  remove(col: string, id: string) { return firstValueFrom(this.http.delete(`${this.base}/${col}/${id}`)); }
  reorder(col: string, ids: string[]) { return firstValueFrom(this.http.post(`${this.base}/${col}/reorder`, { ids })); }
  raw<T = any>(method: 'GET' | 'POST' | 'PUT', path: string, body?: any) { return firstValueFrom(this.http.request<T>(method, `${this.base}/${path}`, { body })); }
  schema() { return (this.schemaCache ??= firstValueFrom(this.http.get<any>(`${this.base}/schema`))); }

  /** multipart upload with progress (0–100) */
  upload(files: File[], onProgress?: (p: number) => void): Promise<{ items: any[]; errors: any[] }> {
    const fd = new FormData(); files.forEach((f) => fd.append('files', f));
    return firstValueFrom(this.http.post<any>(`${this.base}/media`, fd, { reportProgress: true, observe: 'events' }).pipe(
      tap((e) => { if (e.type === HttpEventType.UploadProgress && e.total) onProgress?.(Math.round((100 * e.loaded) / e.total)); }),
      filter((e) => e.type === HttpEventType.Response), map((e: any) => e.body)) as Observable<any>);
  }
  async csv(status = '') {
    const blob = await firstValueFrom(this.http.get(`${this.base}/enquiries-export.csv`, { params: status ? { status } : {}, responseType: 'blob' }));
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `busybee-enquiries-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
}

/* ======================================================================
   Helpers
   ====================================================================== */
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null));
export const getPath = (o: any, p: string) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o: any, p: string, v: any) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach((k) => { if (x[k] == null || typeof x[k] !== 'object') x[k] = {}; x = x[k]; }); x[ks[ks.length - 1]] = v; }
export const ytId = (v = '') => { v = String(v).trim(); if (/^[\w-]{11}$/.test(v)) return v; const m = v.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/); return m ? m[1] : ''; };
export const slugify = (s = '') => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
export const thumb = (url = '') => (url.startsWith('/uploads/') && url.endsWith('.webp') && /-\d+x\d+\.webp$/.test(url) ? url.replace(/\.webp$/, '-w480.webp') : url);
export const move = <T>(arr: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; };
export const fmt = (d?: string | Date) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
