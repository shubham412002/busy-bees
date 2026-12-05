import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of, catchError, shareReplay, timeout } from 'rxjs';

/** Thin client for the public API. Relative URLs work in SSR too (resolved against the request). */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private cache = new Map<string, Observable<any>>();
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  get<T = any>(path: string, fallback: T | null = null): Observable<T> {
    const url = `/api/public/${path}`;
    const req$ = this.http.get<T>(url).pipe(timeout(8000), catchError(() => of(fallback as T)));
    if (!this.browser) return req$;
    if (!this.cache.has(url)) {
      const req = req$.pipe(shareReplay({ bufferSize: 1, refCount: false }));
      this.cache.set(url, req);
      setTimeout(() => this.cache.delete(url), 30_000);
    }
    return this.cache.get(url)!;
  }

  post<T = any>(path: string, body: unknown) {
    return this.http.post<T>(`/api/public/${path}`, body);
  }
}
