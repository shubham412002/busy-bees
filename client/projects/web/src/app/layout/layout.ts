import { Component, ChangeDetectionStrategy, ElementRef, HostListener, computed, effect, inject, signal, afterNextRender, DOCUMENT, viewChild, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { filter } from 'rxjs';
import { DIRECTIVES } from '../core/directives';
import { Analytics, HeaderState, Lead, Lightbox, Motion, ScrollLock, WhatsApp } from '../core/services';
import { Site } from '../core/site';
import { Icon } from '../shared/ui';
import { EnquiryForm } from '../shared/enquiry-form';
import { dims, srcset } from '../core/util';

/* ======================================================================
   Header + mobile menu
   Measured header height → --hdr, so sticky rows sit exactly below it.
   Hides on scroll-down, shows on scroll-up, stays visible while "locked".
   ====================================================================== */
@Component({
  selector: 'bb-header', imports: [RouterLink, DIRECTIVES], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.html'
})
export class Header {
  readonly site = inject(Site);
  private hs = inject(HeaderState);
  private lock = inject(ScrollLock);
  private router = inject(Router);
  private doc = inject(DOCUMENT);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly compact = signal(false);
  readonly hidden = signal(false);
  readonly locked = this.hs.locked;
  readonly menuOpen = signal(false);
  readonly menuVisible = signal(false);
  readonly openDd = signal<string | null>(null);
  readonly openGroup = signal<string | null>(null);
  readonly url = signal('/');
  private last = 0; private ticking = false;
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e: any) => {
      this.url.set(e.urlAfterRedirects.split(/[?#]/)[0]); this.closeMenu(); this.openDd.set(null); this.hidden.set(false);
    });
    afterNextRender(() => {
      this.onScroll(); new ResizeObserver(() => this.setVar()).observe(this.navEl());
      // Dark (compact) header whenever the page isn't at the very top. Driven by a sentinel, not scroll events:
      // smooth-scroll / restored positions / programmatic jumps could skip the scroll handler and leave a
      // transparent header with white links over light content.
      const s = this.doc.createElement('div'); s.setAttribute('aria-hidden', 'true');
      s.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:40px;pointer-events:none;visibility:hidden';
      this.doc.body.prepend(s);
      new IntersectionObserver(([e]) => { this.compact.set(!e.isIntersecting); if (e.isIntersecting) this.hidden.set(false); }).observe(s);
    });
    effect(() => { this.locked(); this.hidden(); this.compact(); queueMicrotask(() => this.setVar()); });
  }
  private navEl() { return this.el.nativeElement.querySelector('[data-nav]') as HTMLElement; }
  private setVar() {
    if (!this.browser) return;
    const n = this.navEl(); if (!n) return;
    const hid = this.hidden() && !this.locked();
    this.doc.documentElement.style.setProperty('--hdr', (hid ? 0 : Math.round(n.getBoundingClientRect().height)) + 'px');
  }
  @HostListener('window:scroll') onScroll() {
    if (this.ticking) return; this.ticking = true;
    requestAnimationFrame(() => {
      this.ticking = false;
      const y = window.scrollY, d = y - this.last;
      if (y > 40) this.compact.set(true); // the top sentinel (above) handles going back to transparent
      if (this.menuOpen()) this.hidden.set(false);
      else if (Math.abs(d) > 6) { if (d > 0 && y > 600) this.hidden.set(true); else if (d < 0) this.hidden.set(false); this.last = y; }
      if (y < 40) this.hidden.set(false);
    });
  }
  isCurrent(href?: string) { const u = this.url(); if (!href) return false; return href === '/' ? u === '/' || u === '' : (u + '/').startsWith(href.replace(/\/$/, '') + '/'); }
  groupCurrent(item: any) { return (item.children || []).some((c: any) => this.isCurrent(c.href)); }
  private hoverOpened: string | null = null;
  toggleDd(label: string) {
    if (this.hoverOpened === label && this.openDd() === label) { this.hoverOpened = null; return; } // mouse already opened it
    this.hoverOpened = null; this.openDd.set(this.openDd() === label ? null : label);
  }
  /* The dropdown is driven only by openDd (no CSS :hover/:focus-within), so picking a link really closes it —
     before, the still-hovered / still-focused link kept it visible after navigation. Hover only opens it for a
     real mouse: on touch, pointerenter + click would open-then-toggle-shut. */
  hoverDd(label: string, e: PointerEvent) { if (e.pointerType === 'mouse') { this.hoverOpened = label; this.openDd.set(label); } }
  leaveDd(label: string, e: PointerEvent) { if (e.pointerType === 'mouse' && this.openDd() === label) { this.hoverOpened = null; this.openDd.set(null); } }
  blurDd(label: string, e: FocusEvent) {
    const li = e.currentTarget as HTMLElement, to = e.relatedTarget as Node | null;
    if (to && li.contains(to)) return;
    if (this.openDd() === label && !li.matches(':hover')) this.openDd.set(null);
  }
  pickDd() { this.openDd.set(null); (this.doc.activeElement as HTMLElement | null)?.blur?.(); }
  toggleMenu() { this.menuOpen() ? this.closeMenu() : this.openMenu(); }
  openMenu() {
    this.menuVisible.set(true); this.lock.lock();
    requestAnimationFrame(() => requestAnimationFrame(() => this.menuOpen.set(true)));
    setTimeout(() => this.el.nativeElement.querySelector<HTMLElement>('#menu a, #menu button')?.focus(), 350);
  }
  closeMenu() {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false); this.lock.unlock();
    setTimeout(() => { if (!this.menuOpen()) this.menuVisible.set(false); }, 800);
  }
  @HostListener('document:keydown.escape') esc() { if (this.menuOpen()) this.closeMenu(); this.openDd.set(null); }
  @HostListener('document:click', ['$event']) outside(e: MouseEvent) { if (!(e.target as HTMLElement).closest?.('.has-dd')) this.openDd.set(null); }
}

/* ======================================================================
   Footer
   ====================================================================== */
@Component({
  selector: 'bb-footer', imports: [RouterLink, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './footer.html'
})
export class Footer {
  readonly site = inject(Site);
  private motion = inject(Motion);
  readonly year = new Date().getFullYear();
  toTop(e: Event) { e.preventDefault(); this.motion.scrollTo(0); }
}

/* ======================================================================
   Floating CTA (desktop pill / mobile Call+Enquire bar), glowing WhatsApp, scroll-to-top
   ====================================================================== */
@Component({
  selector: 'bb-floating', imports: [DIRECTIVES, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <div class="float-cta" [class.is-hidden]="hideCta()">
    <a href="/contact-us/" class="float-cta__desk btn-glitter" bbLead bbMagnetic data-track="float_cta_click">Let's create your story <span class="btn__arrow">→</span></a>
    <div class="float-cta__mob">
      <a [href]="'tel:' + (site.settings().phoneHref || '')" class="float-cta__call" data-track="phone_click" data-track-label="sticky_mobile"><bb-icon name="phone" /> Call</a>
      <a href="/contact-us/" bbLead class="float-cta__enq" data-track="float_cta_click" data-track-label="sticky_mobile">Enquire now</a>
    </div>
  </div>
  <a class="wa-fab" bbWa="photography" data-track-label="fab" aria-label="Chat with Busy Bee Studio on WhatsApp">
    <span class="wa-fab__ring" aria-hidden="true"></span><span class="wa-fab__ring wa-fab__ring--2" aria-hidden="true"></span>
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm0 23.7a10.7 10.7 0 0 1-5.5-1.5l-.4-.2-3.9 1 1-3.8-.2-.4A10.7 10.7 0 1 1 16 26.7Zm5.9-8c-.3-.2-1.9-1-2.2-1-.3-.2-.5-.2-.8.1l-1 1.3c-.2.2-.4.3-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.8-.5h-.6a1.2 1.2 0 0 0-.9.4 3.8 3.8 0 0 0-1.2 2.9 6.7 6.7 0 0 0 1.4 3.5 15.4 15.4 0 0 0 5.9 5.2c2.2.9 3 1 4.1.9.7-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6l-.6-.3Z"/></svg>
    <span class="wa-fab__tip">Chat on WhatsApp</span>
  </a>
  <button class="to-top" type="button" [class.is-visible]="showTop()" [style.--p]="progress()" aria-label="Scroll to top" (click)="top()">
    <svg viewBox="0 0 36 36" width="46" height="46" aria-hidden="true"><circle class="to-top__track" cx="18" cy="18" r="16"/><circle class="to-top__prog" cx="18" cy="18" r="16" pathLength="100"/></svg>
    <span aria-hidden="true">↑</span>
  </button>`
})
export class Floating {
  readonly site = inject(Site);
  private motion = inject(Motion);
  private an = inject(Analytics);
  private router = inject(Router);
  readonly showTop = signal(false);
  readonly progress = signal('100');
  readonly overForm = signal(false);
  readonly overHero = signal(true);
  readonly desktop = signal(false);
  readonly hideCta = computed(() => this.overForm() || (this.overHero() && this.desktop()));
  private ticking = false;
  private ios: IntersectionObserver[] = [];
  private browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    afterNextRender(() => {
      const mq = matchMedia('(min-width: 992px)'); this.desktop.set(mq.matches); mq.addEventListener('change', () => this.desktop.set(mq.matches));
      this.watch();
    });
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => { if (this.browser) setTimeout(() => this.watch(), 300); });
  }
  private watch() {
    this.ios.forEach((o) => o.disconnect()); this.ios = [];
    const hero = document.querySelector('.hero, .phero');
    this.overHero.set(!!hero);
    if (hero) { const o = new IntersectionObserver(([e]) => this.overHero.set(e.isIntersecting), { threshold: 0.35 }); o.observe(hero); this.ios.push(o); }
    const forms = Array.from(document.querySelectorAll('#enquire, .contact'));
    this.overForm.set(false);
    if (forms.length) { const seen = new Map<Element, boolean>(); const o = new IntersectionObserver((es) => { es.forEach((x) => seen.set(x.target, x.isIntersecting)); this.overForm.set([...seen.values()].some(Boolean)); }, { threshold: 0.12 }); forms.forEach((f) => o.observe(f)); this.ios.push(o); }
  }
  @HostListener('window:scroll') onScroll() {
    if (this.ticking) return; this.ticking = true;
    requestAnimationFrame(() => {
      this.ticking = false;
      const h = document.documentElement.scrollHeight - innerHeight, y = scrollY;
      this.showTop.set(y > innerHeight * 0.8);
      this.progress.set(String(100 - (h > 0 ? Math.min(100, (y / h) * 100) : 0)));
    });
  }
  top() { this.an.track('scroll_to_top'); this.motion.scrollTo(0); }
}

/* ======================================================================
   Enquiry popup — opens from any CTA, and automatically after the visitor has
   spent N seconds on the site (Admin › Settings, default 60), once per session.
   ====================================================================== */
@Component({
  selector: 'bb-lead-modal', imports: [DIRECTIVES, Icon, EnquiryForm], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (visible()) {
  <div class="lead" [class.is-open]="shown()" role="dialog" aria-modal="true" aria-labelledby="lead-title" (keydown)="trap($event)">
    <div class="lead__backdrop" (click)="close()"></div>
    <div class="lead__panel">
      <button class="lead__close" type="button" (click)="close()" aria-label="Close enquiry form">✕</button>
      <div class="lead__media" aria-hidden="true">
        <img [bbImg]="image()" alt="">
        <div class="lead__media-copy">
          <p class="eyebrow eyebrow--light">Dates fill up fast</p>
          @if (quote()) { <p class="lead__quote">“{{ quote()!.text }}”</p><p class="lead__cite">{{ quote()!.name }} · {{ quote()!.source }}</p> }
          @if (site.settings().ratings?.google?.value) { <p class="lead__rating">★ {{ site.settings().ratings.google.value }} on Google · {{ site.settings().ratings.google.count }} reviews</p> }
        </div>
      </div>
      <div class="lead__body" data-lenis-prevent>
        <p class="eyebrow eyebrow--light">Check availability</p>
        <h2 class="lead__title" id="lead-title">Let's create something <em>you'll keep forever.</em></h2>
        <p class="lead__sub">Share a few details — we reply personally, usually the same working day.</p>
        <bb-enquiry-form variant="modal" idp="lm" />
        <a class="lead__wa" bbWa="photography" data-track-label="lead_modal"><bb-icon name="whatsapp" /> Prefer WhatsApp? Chat with Busy Bee</a>
      </div>
    </div>
  </div>
  }`
})
export class LeadModal {
  readonly site = inject(Site);
  private lead = inject(Lead);
  private lock = inject(ScrollLock);
  private an = inject(Analytics);
  private router = inject(Router);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly visible = signal(false);
  readonly shown = signal(false);
  readonly reviews = signal<any[]>([]);
  readonly quote = computed(() => this.reviews()[3] || this.reviews()[0] || null);
  readonly image = computed(() => this.site.settings().ogImage || '');
  private from: HTMLElement | null = null;

  constructor() {
    effect(() => { const o = this.lead.open(); o ? this.show() : this.hide(); });
    afterNextRender(() => this.timer());
  }
  setReviews(r: any[]) { this.reviews.set(r || []); }
  private show() {
    if (this.visible()) return;
    this.from = document.activeElement as HTMLElement;
    this.visible.set(true); this.lock.lock();
    try { sessionStorage.setItem('bb_lead_shown', '1'); } catch { }
    requestAnimationFrame(() => requestAnimationFrame(() => this.shown.set(true)));
    setTimeout(() => {
      const f = this.el.nativeElement.querySelector<HTMLElement>(matchMedia('(min-width: 992px)').matches ? 'input[name=name]' : '.lead__close'); f?.focus();
    }, 450);
    this.an.track('lead_modal_open', { trigger: this.lead.trigger() });
  }
  private hide() {
    if (!this.visible()) return;
    this.shown.set(false); this.lock.unlock();
    setTimeout(() => this.visible.set(false), 500);
    this.from?.focus?.({ preventScroll: true });
  }
  close() { this.lead.hide(); this.an.track('lead_modal_close'); }
  @HostListener('document:keydown.escape') esc() { if (this.visible()) this.close(); }
  trap(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const f = Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not(.hp), textarea')).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  private timer() {
    const store = (k: string, s = false) => { try { return (s ? sessionStorage : localStorage).getItem(k); } catch { return null; } };
    const iv = setInterval(() => {
      const delay = Number(this.site.settings().leadPopupDelay ?? 60);
      if (!delay || store('bb_lead_shown', true) === '1' || store('bb_lead_done') === '1') { if (delay === 0 || store('bb_lead_done') === '1') clearInterval(iv); return; }
      if (document.hidden) return;
      let t = parseInt(store('bb_time', true) || '0', 10) + 1;
      try { sessionStorage.setItem('bb_time', String(t)); } catch { }
      if (t < delay) return;
      const onContact = this.router.url.startsWith('/contact-us');
      const busy = onContact || this.visible() || document.body.classList.contains('is-locked') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
      if (busy) return;
      clearInterval(iv);
      this.lead.show('timer_' + delay + 's');
    }, 1000);
  }
}

/* ======================================================================
   Lightbox (photos with prev/next/swipe + YouTube / MP4)
   ====================================================================== */
@Component({
  selector: 'bb-lightbox', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (vis()) {
  <div class="lightbox" [class.is-open]="shown()" [class.is-video]="!!lb.video()" [class.is-single]="lb.images().length < 2" data-lenis-prevent role="dialog" aria-modal="true" aria-label="Media viewer"
    [class.has-thumbs]="lb.images().length > 1" (click)="bg($event)" (touchstart)="ts($event)" (touchmove)="tm($event)" (touchend)="te($event)" (touchcancel)="te($event)" (keydown)="key($event)">
    <button class="lightbox__close" type="button" (click)="lb.close()" aria-label="Close" #closeBtn>✕</button>
    <button class="lightbox__nav lightbox__nav--prev" type="button" (click)="move(-1)" aria-label="Previous photo">←</button>
    <div class="lightbox__stage" data-stage>
      @if (lb.video(); as v) {
        @if (v.id) {
          <iframe [src]="yt(v.id)" [title]="v.title" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
          <a class="lightbox__yt" [href]="'https://www.youtube.com/watch?v=' + v.id" target="_blank" rel="noopener" data-track="youtube_click">Watch on YouTube <span>↗</span></a>
        }
        @else { <video [src]="v.src" controls autoplay playsinline style="max-width:100%;max-height:100%"></video> }
      } @else if (cur(); as im) {
        @for (k of [lb.index()]; track k) { <!-- keyed by index: each photo gets a fresh element + entrance -->
          <img [src]="im.url" [attr.srcset]="set(im.url)" sizes="(max-width: 767px) 100vw, 86vw" [alt]="im.alt || ''" decoding="async"
            [class.is-dragging]="dx() !== 0" [style.translate]="dx() ? dx() + 'px 0' : null" [style.opacity]="dx() ? 1 - Math.min(Math.abs(dx()) / 600, .45) : null" [attr.data-dir]="dir()">
        }
      }
    </div>
    <button class="lightbox__nav lightbox__nav--next" type="button" (click)="move(1)" aria-label="Next photo">→</button>
    <p class="lightbox__count" aria-live="polite">{{ lb.images().length > 1 ? (lb.index() + 1) + ' / ' + lb.images().length : '' }}</p>
    @if (!lb.video() && lb.images().length > 1) {
      <div class="lightbox__thumbs" #thumbs role="tablist" aria-label="All photos">
        @for (t of lb.images(); track $index) {
          <button type="button" role="tab" class="lightbox__thumb" [class.is-active]="$index === lb.index()" [attr.aria-selected]="$index === lb.index()" [attr.aria-label]="'Photo ' + ($index + 1)" (click)="go($index)">
            <img [src]="thumb(t.url)" alt="" loading="lazy" decoding="async"></button>
        }
      </div>
    }
  </div>
  }`
})
export class LightboxView {
  readonly lb = inject(Lightbox);
  private lock = inject(ScrollLock);
  private san = inject(DomSanitizer);
  readonly vis = signal(false);
  readonly shown = signal(false);
  readonly cur = computed(() => this.lb.images()[this.lb.index()]);
  readonly closeBtn = viewChild<ElementRef<HTMLElement>>('closeBtn');
  private from: HTMLElement | null = null; private sx: number | null = null;
  constructor() {
    effect(() => {
      const open = this.lb.isOpen();
      if (open && !this.vis()) { this.from = document.activeElement as HTMLElement; this.vis.set(true); this.lock.lock(); requestAnimationFrame(() => requestAnimationFrame(() => { this.shown.set(true); this.closeBtn()?.nativeElement.focus(); })); }
      else if (!open && this.vis()) { this.shown.set(false); this.lock.unlock(); setTimeout(() => this.vis.set(false), 350); this.from?.focus?.({ preventScroll: true }); }
    });
    effect(() => { // preload neighbours at the size the screen will actually use
      const ims = this.lb.images(), i = this.lb.index(); if (ims.length < 2 || typeof Image === 'undefined') return;
      [i + 1, i - 1].forEach((k) => { const x = ims[(k + ims.length) % ims.length]; if (!x) return; const im = new Image(); im.sizes = innerWidth < 768 ? '100vw' : '86vw'; const s = srcset(x.url); if (s) im.srcset = s; im.src = x.url; });
    });
    effect(() => { // keep the active thumbnail in view
      const i = this.lb.index(), strip = this.thumbs()?.nativeElement; if (!strip) return;
      queueMicrotask(() => (strip.children[i] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }));
    });
  }
  readonly thumbs = viewChild<ElementRef<HTMLElement>>('thumbs');
  readonly Math = Math;
  readonly dx = signal(0);          // finger offset while swiping
  readonly dir = signal<'next' | 'prev' | ''>('');
  private sy: number | null = null; private horiz: boolean | null = null;
  thumb(url: string) { return /^\/uploads\/.+\.webp$/.test(url) && dims(url, [0, 0])[0] > 480 ? url.replace(/\.webp$/, '-w480.webp') : url; }
  go(i: number) { this.dir.set(i > this.lb.index() ? 'next' : 'prev'); this.lb.index.set(i); }
  move(d: number) { this.dir.set(d > 0 ? 'next' : 'prev'); this.lb.step(d); }
  // youtube.com/embed (not -nocookie) + origin + a referrer: YouTube now refuses embeds it can't identify ("Video unavailable" / error 153)
  yt(id: string) {
    const origin = typeof location !== 'undefined' ? `&origin=${encodeURIComponent(location.origin)}` : '';
    return this.san.bypassSecurityTrustResourceUrl(`https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1&enablejsapi=0${origin}`);
  }
  readonly set = srcset; // right-sized copy for the screen → the viewer opens fast; server falls back to the master
  bg(e: MouseEvent) { const t = e.target as HTMLElement; if (t.classList.contains('lightbox') || t.hasAttribute('data-stage')) this.lb.close(); }
  key(e: KeyboardEvent) {
    if (e.key === 'Escape') this.lb.close();
    if (this.lb.video()) return;
    if (e.key === 'ArrowRight') this.move(1);
    if (e.key === 'ArrowLeft') this.move(-1);
  }
  @HostListener('document:keydown.escape') esc() { if (this.vis()) this.lb.close(); }
  /* swipe: the photo follows the finger; release past 60px (or a quick flick) → next/previous, else snap back */
  private t0 = 0;
  ts(e: TouchEvent) { if (this.lb.video() || this.lb.images().length < 2 || e.touches.length > 1) return; this.sx = e.touches[0].clientX; this.sy = e.touches[0].clientY; this.horiz = null; this.t0 = Date.now(); }
  tm(e: TouchEvent) {
    if (this.sx === null || this.sy === null) return;
    const dx = e.touches[0].clientX - this.sx, dy = e.touches[0].clientY - this.sy;
    if (this.horiz === null && Math.hypot(dx, dy) > 8) this.horiz = Math.abs(dx) > Math.abs(dy);
    if (this.horiz) { e.preventDefault?.(); this.dx.set(dx); }
  }
  te(e: TouchEvent) {
    if (this.sx === null) return;
    const dx = this.dx(), fast = Math.abs(dx) > 25 && Date.now() - this.t0 < 250;
    this.sx = this.sy = null; this.horiz = null; this.dx.set(0);
    if (Math.abs(dx) > 60 || fast) this.move(dx < 0 ? 1 : -1);
  }
}

/* ======================================================================
   Custom cursor (desktop only)
   ====================================================================== */
@Component({
  selector: 'bb-cursor', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="cursor" [class.has-logo]="logo()" aria-hidden="true" #c>
    @if (logo(); as src) { <img class="cursor__logo" [src]="src" alt=""> }
    <span class="cursor__label" #l></span>
  </div>`
})
export class Cursor {
  readonly c = viewChild<ElementRef<HTMLElement>>('c');
  readonly l = viewChild<ElementRef<HTMLElement>>('l');
  private motion = inject(Motion);
  private site = inject(Site);
  // Admin › Settings › "Mouse cursor logo"; empty = the site logo (dark-background version first, it sits on a dark disc)
  readonly logo = computed(() => { const s = this.site.settings() || {}; return s.cursorLogo || s.logoDarkUrl || s.logoUrl || '/monogram.svg'; });
  constructor() {
    afterNextRender(() => {
      if (!this.motion.fine || this.motion.reduced) return;
      document.documentElement.classList.add('has-cursor');
      const cur = this.c()!.nativeElement, lab = this.l()!.nativeElement;
      let mx = -100, my = -100, cx = -100, cy = -100;
      addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
      const loop = () => { cx += (mx - cx) * 0.22; cy += (my - cy) * 0.22; cur.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); }; loop();
      document.addEventListener('mouseover', (e) => {
        const t = e.target as HTMLElement, lb = t.closest?.('[data-cursor]');
        if (lb) { cur.classList.add('is-label'); cur.classList.remove('is-link'); lab.textContent = lb.getAttribute('data-cursor'); return; }
        cur.classList.remove('is-label');
        cur.classList.toggle('is-link', !!t.closest?.('a, button, summary, label'));
        cur.classList.toggle('is-hidden', !!t.closest?.('iframe, input, textarea, select'));
      });
      document.addEventListener('mouseleave', () => cur.classList.add('is-hidden'));
      document.addEventListener('mouseenter', () => cur.classList.remove('is-hidden'));
    });
  }
}

export const LAYOUT = [Header, Footer, Floating, LeadModal, LightboxView, Cursor];
void WhatsApp;
