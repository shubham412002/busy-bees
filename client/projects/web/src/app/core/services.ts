import { Injectable, PLATFORM_ID, computed, inject, signal, DOCUMENT } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Site } from './site';

export const isBrowser = () => isPlatformBrowser(inject(PLATFORM_ID));

/* ------------------------------------------------------------------
   WhatsApp — builds context-aware wa.me links
   ------------------------------------------------------------------ */
const LABELS: Record<string, string> = {
  Wedding: 'wedding photography', 'Candid Wedding': 'candid wedding photography', 'Pre-Wedding': 'pre-wedding shoot', 'Wedding Films': 'wedding films',
  Maternity: 'maternity shoot', 'Newborn & Kids': 'newborn & kids photography', 'Newborn / Kids': 'newborn & kids photography', Events: 'event photography', Event: 'event photography',
  Commercial: 'commercial photography', 'Food & Jewellery': 'food & jewellery photography', 'Photo Booth': 'custom photo booth', Other: 'photography services',
  'video review': "work — I'd like to share a video review"
};
export const SERVICE_TO_TYPE: Record<string, string> = {
  Wedding: 'Wedding', 'Candid Wedding': 'Wedding', 'Wedding Films': 'Wedding', 'Pre-Wedding': 'Pre-Wedding', Maternity: 'Maternity', 'Newborn & Kids': 'Newborn / Kids',
  Events: 'Event', 'Photo Booth': 'Event', Commercial: 'Commercial', 'Food & Jewellery': 'Commercial'
};

@Injectable({ providedIn: 'root' })
export class WhatsApp {
  private site = inject(Site);
  /** Service the visitor has shown interest in (updates every WhatsApp link + pre-selects forms) */
  readonly service = signal('');

  url(service?: string, extra = '') {
    const s = this.site.settings();
    const svc = service || this.service();
    const label = !svc || svc === 'photography' ? 'photography services' : LABELS[svc] || svc.toLowerCase();
    let msg = String(s.whatsappTemplate || "Hi Busy Bee Studio, I'm interested in your {service}.").replace('{service}', label);
    if (extra) msg += '\n\n' + extra;
    return `https://wa.me/${s.whatsapp || '919699577832'}?text=${encodeURIComponent(msg)}`;
  }
  readonly link = computed(() => this.url(this.service()));
}

/* ------------------------------------------------------------------
   Lead modal state
   ------------------------------------------------------------------ */
@Injectable({ providedIn: 'root' })
export class Lead {
  readonly open = signal(false);
  readonly trigger = signal('');
  show(trigger = 'cta') { this.trigger.set(trigger); this.open.set(true); }
  hide() { this.open.set(false); }
}

/* ------------------------------------------------------------------
   Lightbox state (photo galleries + YouTube films)
   ------------------------------------------------------------------ */
export interface LbImage { url: string; alt?: string }
@Injectable({ providedIn: 'root' })
export class Lightbox {
  readonly images = signal<LbImage[]>([]);
  readonly index = signal(0);
  readonly video = signal<{ id?: string; src?: string; title: string } | null>(null);
  readonly isOpen = computed(() => this.images().length > 0 || !!this.video());
  openImages(images: LbImage[], index = 0) { this.video.set(null); this.images.set(images); this.index.set(index); }
  openVideo(id: string, title = 'Busy Bee Studio film') { this.images.set([]); this.video.set({ id, title }); }
  openFile(src: string, title = 'Video review') { this.images.set([]); this.video.set({ src, title }); }
  close() { this.images.set([]); this.video.set(null); }
  step(d: number) { const n = this.images().length; if (n) this.index.set((this.index() + d + n) % n); }
}

/* ------------------------------------------------------------------
   Scroll lock shared by menu / lead modal / lightbox (iOS-safe)
   ------------------------------------------------------------------ */
@Injectable({ providedIn: 'root' })
export class ScrollLock {
  private doc = inject(DOCUMENT);
  private depth = 0; private y = 0;
  lenis: any = null;
  lock() {
    if (++this.depth > 1) return;
    const w = this.doc.defaultView!; this.y = w.scrollY;
    this.doc.body.classList.add('is-locked'); this.doc.documentElement.classList.add('is-scroll-locked');
    this.lenis?.stop();
    if (!w.matchMedia('(hover: hover) and (pointer: fine)').matches) { this.doc.body.classList.add('is-fixed-lock'); this.doc.body.style.top = -this.y + 'px'; }
  }
  unlock() {
    if (this.depth === 0 || --this.depth > 0) return;
    const b = this.doc.body;
    b.classList.remove('is-locked'); this.doc.documentElement.classList.remove('is-scroll-locked');
    if (b.classList.contains('is-fixed-lock')) { b.classList.remove('is-fixed-lock'); b.style.top = ''; this.doc.defaultView!.scrollTo(0, this.y); }
    this.lenis?.start();
  }
}

/* ------------------------------------------------------------------
   Header state: height (drives --hdr) + lock while in story sections
   ------------------------------------------------------------------ */
@Injectable({ providedIn: 'root' })
export class HeaderState {
  readonly locks = signal(0);
  readonly locked = computed(() => this.locks() > 0);
  lock() { this.locks.update((n) => n + 1); }
  unlock() { this.locks.update((n) => Math.max(0, n - 1)); }
}

/* ------------------------------------------------------------------
   Analytics: GA4 / GTM / Meta Pixel (IDs from Admin › Settings)
   ------------------------------------------------------------------ */
const FB_MAP: Record<string, string> = { generate_lead: 'Lead', whatsapp_click: 'Contact', phone_click: 'Contact', email_click: 'Contact', form_start: 'InitiateCheckout' };
@Injectable({ providedIn: 'root' })
export class Analytics {
  private doc = inject(DOCUMENT);
  private browser = isPlatformBrowser(inject(PLATFORM_ID));
  private loaded = false;
  init(a: any = {}) {
    const w: any = this.doc.defaultView; if (!this.browser || !w || this.loaded) return; this.loaded = true;
    w.dataLayer = w.dataLayer || [];
    const load = (src: string) => { const s = this.doc.createElement('script'); s.async = true; s.src = src; this.doc.head.appendChild(s); };
    if (a.gtmId) { w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' }); load('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(a.gtmId)); }
    if (a.ga4Id) { w.gtag = w.gtag || function () { w.dataLayer.push(arguments); }; w.gtag('js', new Date()); w.gtag('config', a.ga4Id); load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(a.ga4Id)); }
    if (a.metaPixelId) {
      const n: any = (w.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
      if (!w._fbq) w._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      load('https://connect.facebook.net/en_US/fbevents.js'); w.fbq('init', a.metaPixelId); w.fbq('track', 'PageView');
    }
    this.ids = a;
  }
  private ids: any = {};
  track(name: string, params: Record<string, unknown> = {}) {
    const w: any = this.doc.defaultView; if (!this.browser || !w) return;
    params = { ...params, page_path: w.location.pathname };
    try {
      (w.dataLayer = w.dataLayer || []).push({ event: name, ...params });
      if (this.ids.ga4Id && w.gtag) w.gtag('event', name, params);
      if (this.ids.metaPixelId && w.fbq) FB_MAP[name] ? w.fbq('track', FB_MAP[name], params) : w.fbq('trackCustom', name, params);
    } catch { /* never break UX */ }
  }
  pageview(path: string) {
    const w: any = this.doc.defaultView; if (!this.browser || !w) return;
    if (this.ids.ga4Id && w.gtag) w.gtag('event', 'page_view', { page_path: path });
    if (this.ids.metaPixelId && w.fbq) w.fbq('track', 'PageView');
  }
}

/* ------------------------------------------------------------------
   Motion: Lenis smooth scroll + GSAP/ScrollTrigger, loaded lazily in the browser
   ------------------------------------------------------------------ */
@Injectable({ providedIn: 'root' })
export class Motion {
  private doc = inject(DOCUMENT);
  private lock = inject(ScrollLock);
  lenis: any = null;
  gsap: any = null; ST: any = null;
  private ready: Promise<void> | null = null;

  get reduced() { return !!this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  get fine() { return !!this.doc.defaultView?.matchMedia('(hover: hover) and (pointer: fine)').matches; }

  load(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      gsap.registerPlugin(ScrollTrigger);
      this.gsap = gsap; this.ST = ScrollTrigger;
      if (!this.reduced && this.fine) {
        const { default: Lenis } = await import('lenis');
        this.lenis = new Lenis({ duration: 1.1, smoothWheel: true, prevent: (node: HTMLElement) => !!node.closest?.('[data-lenis-prevent]') });
        (this.doc.defaultView as any).bbLenis = this.lenis;
        this.lock.lenis = this.lenis;
        this.lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((t: number) => this.lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
      }
    })();
    return this.ready;
  }
  scrollTo(target: HTMLElement | number, offset = 0) {
    const w = this.doc.defaultView!;
    if (this.lenis) this.lenis.scrollTo(target, { offset, duration: 1.3 });
    else {
      const top = typeof target === 'number' ? target : target.getBoundingClientRect().top + w.scrollY + offset;
      w.scrollTo({ top, behavior: this.reduced ? 'auto' : 'smooth' });
    }
  }
  refresh() { this.ST?.refresh(); }
}
