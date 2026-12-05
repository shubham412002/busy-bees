import { Component, ChangeDetectionStrategy, inject, afterNextRender, DOCUMENT } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { LAYOUT } from './layout/layout';
import { Analytics, Motion } from './core/services';
import { Site } from './core/site';

@Component({
  selector: 'app-root', imports: [RouterOutlet, LAYOUT], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#main">Skip to content</a>
    <bb-cursor />
    <bb-header />
    <main id="main"><router-outlet /></main>
    <bb-footer />
    <bb-floating />
    <bb-lead-modal />
    <bb-lightbox />`
})
export class App {
  private router = inject(Router);
  private motion = inject(Motion);
  private an = inject(Analytics);
  private site = inject(Site);
  private doc = inject(DOCUMENT);

  constructor() {
    afterNextRender(() => {
      const html = this.doc.documentElement, body = this.doc.body;
      html.classList.add('bb-ready');
      body.classList.remove('is-loading');
      requestAnimationFrame(() => body.classList.add('is-ready'));
      this.an.init(this.site.settings().analytics || {});
      this.motion.load();
      this.delegatedTracking();
      this.glitter();

      this.router.events.pipe(filter((e) => e instanceof NavigationStart)).subscribe(() => body.classList.remove('is-ready'));
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e: any) => {
        this.motion.lenis?.scrollTo(0, { immediate: true, force: true });
        requestAnimationFrame(() => body.classList.add('is-ready'));
        setTimeout(() => this.motion.refresh(), 400);
        this.an.pageview(e.urlAfterRedirects);
      });
      // in-page anchors (#stories etc.) with smooth scroll + header offset
      this.doc.addEventListener('click', (ev) => {
        const a = (ev.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
        if (!a) return; const id = a.getAttribute('href')!; if (id.length < 2) return;
        const t = this.doc.getElementById(id.slice(1)); if (!t) return;
        ev.preventDefault(); this.motion.scrollTo(t, id === '#top' ? 0 : -60);
      });
    });
  }

  /** any element with data-track="event_name" (+ optional data-track-label) is tracked on click */
  private delegatedTracking() {
    this.doc.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest?.('[data-track]') as HTMLElement | null;
      if (el) this.an.track(el.getAttribute('data-track')!, { label: el.getAttribute('data-track-label') || el.textContent?.trim().slice(0, 60) });
    });
    const marks = [25, 50, 75, 100], sent: Record<number, boolean> = {}; let t = 0;
    addEventListener('scroll', () => {
      const n = Date.now(); if (n - t < 400) return; t = n;
      const h = this.doc.documentElement.scrollHeight - innerHeight; if (h <= 0) return;
      const pct = (scrollY / h) * 100;
      marks.forEach((m) => { if (pct >= m - 1 && !sent[m]) { sent[m] = true; this.an.track('scroll_depth', { percent: m }); } });
    }, { passive: true });
  }

  /** glitter sparkles on buttons (hover on desktop, tap on touch) */
  private glitter() {
    if (this.motion.reduced) return;
    const targets = '.btn, .float-cta__desk, .float-cta__enq, .nav__cta';
    const burst = (el: HTMLElement, x: number, y: number) => {
      const r = el.getBoundingClientRect();
      for (let i = 0; i < 7; i++) {
        const s = this.doc.createElement('span'); s.className = 'sparkle';
        const px = x - r.left, py = y - r.top, a = Math.random() * Math.PI * 2, d = 14 + Math.random() * 26, sz = 5 + Math.random() * 6;
        s.style.setProperty('--x0', px + 'px'); s.style.setProperty('--y0', py + 'px');
        s.style.setProperty('--x1', px + Math.cos(a) * d + 'px'); s.style.setProperty('--y1', py + Math.sin(a) * d + 'px');
        s.style.animationDelay = i * 0.04 + 's'; s.style.width = s.style.height = sz + 'px';
        el.appendChild(s); setTimeout(() => s.remove(), 1100);
      }
    };
    this.doc.addEventListener('pointerenter', (e: any) => {
      const el = e.target?.closest?.(targets) as any;
      if (el && e.target === el && e.pointerType === 'mouse') { if (el._sp && Date.now() - el._sp < 700) return; el._sp = Date.now(); burst(el, e.clientX, e.clientY); }
    }, true);
    this.doc.addEventListener('pointerdown', (e: any) => { const el = e.target?.closest?.(targets + ', .wa-fab'); if (el && e.pointerType !== 'mouse') burst(el, e.clientX, e.clientY); }, true);
  }
}
