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
  err(e: any) { this.show(typeof e === 'string' ? e : e?.error?.error || e?.message || 'Something went wrong', 'err'); }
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
// small preview copy, but only when one was made (the original is wider than 480px)
export const thumb = (url = '') => { const m = url.startsWith('/uploads/') ? url.match(/-(\d+)x\d+\.webp$/) : null; return m && +m[1] > 480 ? url.replace(/\.webp$/, '-w480.webp') : url; };
export const move = <T>(arr: T[], i: number, d: number) => { const j = i + d; if (j < 0 || j >= arr.length) return arr; const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; };
export const fmt = (d?: string | Date) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

/* ======================================================================
   Installable app (PWA) + new-lead notifications
   ====================================================================== */
@Injectable({ providedIn: 'root' })
export class Pwa {
  private api = inject(AdminApi);
  private prompt: any = null;
  /** Android / desktop Chrome & Edge: the browser offered to install */
  readonly canInstall = signal(false);
  readonly installed = signal(typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true));
  readonly isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  readonly secure = window.isSecureContext;
  readonly pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  readonly pushOn = signal(false);
  readonly permission = signal<string>('Notification' in window ? Notification.permission : 'unsupported');
  private reg: Promise<ServiceWorkerRegistration | null> = Promise.resolve(null);

  constructor() {
    if ('serviceWorker' in navigator && this.secure) {
      this.reg = navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch((e) => { console.warn('Service worker not registered', e); return null; });
      this.reg.then((r) => r?.pushManager?.getSubscription()).then((s) => this.pushOn.set(!!s)).catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.prompt = e; this.canInstall.set(true); });
    window.addEventListener('appinstalled', () => { this.prompt = null; this.canInstall.set(false); this.installed.set(true); });
  }
  async install() {
    if (!this.prompt) return;
    this.prompt.prompt();
    const r = await this.prompt.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') this.canInstall.set(false);
    this.prompt = null;
  }
  /** returns a message to show the user */
  async enablePush(): Promise<string> {
    if (!this.secure) return 'Notifications need the secure (https://) address of your website, or localhost on this computer.';
    if (!this.pushSupported) return this.isIos ? 'On iPhone: first add this app to your Home Screen (Share → Add to Home Screen), open it from there, then turn notifications on.' : 'This browser does not support notifications.';
    const perm = await Notification.requestPermission(); this.permission.set(perm);
    if (perm !== 'granted') return 'Notifications are blocked. Allow them for this site in your browser or phone settings, then try again.';
    const reg = await this.reg; if (!reg) return 'The app could not start its background helper. Reload the page and try again.';
    const { key } = await this.api.raw<any>('GET', 'push/key');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    await this.api.raw('POST', 'push/subscribe', { subscription: sub.toJSON() });
    this.pushOn.set(true);
    return '';
  }
  async disablePush() {
    const reg = await this.reg; const sub = await reg?.pushManager.getSubscription();
    if (sub) { await this.api.raw('POST', 'push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
    this.pushOn.set(false);
  }
  test() { return this.api.raw<any>('POST', 'push/test'); }
}
function b64ToBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
