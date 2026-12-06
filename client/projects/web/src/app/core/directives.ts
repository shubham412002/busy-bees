import { Directive, ElementRef, HostListener, Renderer2, afterNextRender, computed, effect, inject, input, signal, DestroyRef } from '@angular/core';
import { Router } from '@angular/router';
import { dims, srcset } from './util';
import { HeaderState, Lead, Motion, WhatsApp, isBrowser } from './services';

/* One shared IntersectionObserver per purpose keeps things light */
function sharedObserver(rootMargin: string, threshold = 0) {
  const cbs = new Map<Element, () => void>();
  let io: IntersectionObserver | null = null;
  return {
    observe(el: Element, cb: () => void) {
      if (typeof IntersectionObserver === 'undefined') { cb(); return; }
      io ??= new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { const f = cbs.get(e.target); cbs.delete(e.target); io!.unobserve(e.target); f?.(); } }), { rootMargin, threshold });
      cbs.set(el, cb); io.observe(el);
    },
    unobserve(el: Element) { cbs.delete(el); io?.unobserve(el); }
  };
}
// fires just before an element scrolls into view, so its one-time entrance starts off-screen (no visible→hidden flash)
const revealIO = sharedObserver('0px 0px 12% 0px', 0);

const PH = (w: number, h: number) => `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'%3E%3C/svg%3E`;

/**
 * <img [bbImg]="url"> — the real file is only requested when the image is about to
 * scroll into view; then it fades/animates in. Width/height come from the file name
 * so the layout never jumps. `eager` for above-the-fold images.
 */
@Directive({
  selector: 'img[bbImg]',
  host: {
    '[attr.src]': 'current()', '[attr.data-src]': 'bbImg()', '[attr.srcset]': 'set()', '[attr.sizes]': 'set() ? sizes() : null',
    '[attr.width]': 'wh()[0]', '[attr.height]': 'wh()[1]', '[attr.decoding]': '"async"',
    '[attr.loading]': 'eager() ? null : "lazy"', '[attr.fetchpriority]': 'eager() ? "high" : null',
    '[class.lz]': 'true', '[class.is-loaded]': 'done()', '[class.is-broken]': 'broken()', '(load)': 'onLoad()', '(error)': 'onError()'
  }
})
export class BbImg {
  readonly bbImg = input<string>('');
  readonly eager = input(false);
  readonly sizes = input('(max-width: 767px) 100vw, 50vw');
  readonly w = input<number | undefined>(undefined);
  readonly h = input<number | undefined>(undefined);
  private el = inject<ElementRef<HTMLImageElement>>(ElementRef);
  readonly done = signal(false);
  readonly broken = signal(false);
  readonly wh = computed<[number, number]>(() => (this.w() && this.h() ? [this.w()!, this.h()!] : dims(this.bbImg())));
  // The real file is always in the HTML (good for Google Images too); the browser's native loading="lazy"
  // decides when to fetch it. The old IntersectionObserver swap missed some tiles inside CSS-column
  // galleries, which left them as empty boxes.
  readonly current = computed(() => this.bbImg() || PH(...this.wh()));
  private noSet = signal(false); // a responsive copy is missing → fall back to the main file
  readonly set = computed(() => (!this.noSet() ? srcset(this.bbImg()) : null));

  constructor() {
    afterNextRender(() => {
      const img = this.el.nativeElement;
      if (img.complete && img.naturalWidth > 0) this.onLoad(); // loaded before the app woke up (server-rendered page)
      else if (img.complete && this.bbImg()) this.onError();
      // safety net: never leave a tile invisible if the load event is missed
      setTimeout(() => { if (!this.done() && img.complete && img.naturalWidth > 0) this.onLoad(); }, 4000);
    });
    // when the url changes (e.g. filtered lists), reset
    effect(() => { this.bbImg(); this.done.set(false); this.broken.set(false); this.noSet.set(false); });
  }
  onLoad() {
    const img = this.el.nativeElement;
    if (!img.currentSrc || img.currentSrc.startsWith('data:')) return; // placeholder
    this.done.set(true);
    img.closest('.media')?.classList.add('is-loaded');
  }
  /** a missing file: keep the soft placeholder box instead of the browser's broken-image icon */
  onError() {
    if (!this.bbImg()) return;
    // the -w480/-w960… copy failed (e.g. not created on import): retry once with the full-size file before giving up
    if (this.set()) { this.noSet.set(true); const img = this.el.nativeElement; img.removeAttribute('srcset'); img.src = this.bbImg(); return; }
    this.broken.set(true); this.onLoad();
    // inside a photo grid/card a missing photo is simply left out (no blank tile, no broken-image icon)
    this.el.nativeElement.closest('.gallery__item, .masonry__item, .pcard, .acard, [data-hide-broken]')?.classList.add('is-dead');
  }
  /** used by carousels/lightboxes that need the image now */
  loadNow() { /* native lazy-loading handles it */ }
}

/** [bbReveal] — adds is-in / is-shown when the element scrolls into view (drives CSS animations). */
@Directive({ selector: '[bbReveal]' })
export class BbReveal {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  constructor() {
    afterNextRender(() => revealIO.observe(this.el.nativeElement, () => this.el.nativeElement.classList.add('is-in', 'is-shown')));
    inject(DestroyRef).onDestroy(() => revealIO.unobserve(this.el.nativeElement));
  }
}

/** [bbMagnetic] — button gently follows the cursor (desktop only). */
@Directive({ selector: '[bbMagnetic]' })
export class BbMagnetic {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion = inject(Motion);
  private on = false;
  constructor() { afterNextRender(() => (this.on = this.motion.fine && !this.motion.reduced)); }
  @HostListener('mousemove', ['$event']) move(e: MouseEvent) {
    if (!this.on) return;
    const n = this.el.nativeElement, r = n.getBoundingClientRect();
    n.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
  }
  @HostListener('mouseleave') leave() {
    if (!this.on) return;
    const n = this.el.nativeElement;
    n.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1)'; n.style.transform = '';
    setTimeout(() => (n.style.transition = ''), 600);
  }
}

/** [bbParallax]="10" — image inside drifts while scrolling (GSAP, desktop + motion allowed). */
@Directive({ selector: '[bbParallax]' })
export class BbParallax {
  readonly bbParallax = input<number | string>(10);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion = inject(Motion);
  constructor() {
    let tw: any;
    afterNextRender(async () => {
      if (this.motion.reduced) return;
      await this.motion.load();
      const el = this.el.nativeElement, amt = +this.bbParallax() || 10, target = el.hasAttribute('data-px-self') ? el : el.querySelector('img') || el;
      if (el.hasAttribute('data-px-desktop') && !this.motion.fine) return;
      tw = this.motion.gsap.fromTo(target, { yPercent: -amt / 2 }, { yPercent: amt / 2, ease: 'none', scrollTrigger: { trigger: this.el.nativeElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    inject(DestroyRef).onDestroy(() => { tw?.scrollTrigger?.kill(); tw?.kill(); });
  }
}

/** [bbHeroFx] — hero image + copy parallax. */
@Directive({ selector: '[bbHeroFx]' })
export class BbHeroFx {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion = inject(Motion);
  constructor() {
    const tws: any[] = [];
    afterNextRender(async () => {
      if (this.motion.reduced) return;
      await this.motion.load();
      const g = this.motion.gsap, sec = this.el.nativeElement;
      const media = sec.querySelector('[data-hero-media]'), copy = sec.querySelector('.hero__content, .phero__content');
      if (media) tws.push(g.to(media, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } }));
      if (copy) tws.push(g.to(copy, { yPercent: -16, opacity: 0.25, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } }));
    });
    inject(DestroyRef).onDestroy(() => tws.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); }));
  }
}

/** [bbHeaderLock] — keeps the header visible while this section is on screen. */
@Directive({ selector: '[bbHeaderLock]' })
export class BbHeaderLock {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private hs = inject(HeaderState);
  private locked = false;
  constructor() {
    let io: IntersectionObserver | undefined;
    afterNextRender(() => {
      io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !this.locked) { this.locked = true; this.hs.lock(); }
        else if (!e.isIntersecting && this.locked) { this.locked = false; this.hs.unlock(); }
      }, { rootMargin: '-80px 0px -40% 0px' });
      io.observe(this.el.nativeElement);
    });
    inject(DestroyRef).onDestroy(() => { io?.disconnect(); if (this.locked) this.hs.unlock(); });
  }
}

/** <a bbWa="Wedding"> — WhatsApp link that follows the visitor's chosen service. */
@Directive({ selector: 'a[bbWa]', host: { '[attr.href]': 'href()', target: '_blank', rel: 'noopener', 'data-track': 'whatsapp_click' } })
export class BbWa {
  readonly bbWa = input<string>('');
  readonly waExtra = input<string>('');
  private wa = inject(WhatsApp);
  readonly href = computed(() => {
    const s = this.bbWa();
    return this.wa.url(s === 'video review' ? s : this.wa.service() || s, this.waExtra());
  });
}

/** [bbLead]="service" — opens the enquiry popup (falls back to /contact-us/ without JS). */
@Directive({ selector: '[bbLead]' })
export class BbLead {
  readonly bbLead = input<string>('');
  private lead = inject(Lead);
  private wa = inject(WhatsApp);
  private router = inject(Router);
  private motion = inject(Motion);
  @HostListener('click', ['$event']) click(e: MouseEvent) {
    e.preventDefault();
    if (this.bbLead()) this.wa.service.set(this.bbLead());
    if (this.router.url.replace(/\/$/, '').startsWith('/contact-us')) {
      const f = document.querySelector<HTMLElement>('.contact__form');
      if (f) this.motion.scrollTo(f, -80);
      return;
    }
    this.lead.show('cta');
  }
}

/** [bbHscroll] — pinned horizontal story row (desktop). Pins right below the header. */
@Directive({ selector: '[bbHscroll]' })
export class BbHscroll {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion = inject(Motion);
  constructor() {
    let mm: any;
    afterNextRender(async () => {
      if (this.motion.reduced) return;
      await this.motion.load();
      const g = this.motion.gsap, sec = this.el.nativeElement;
      const pin = sec.querySelector('[data-hscroll]') as HTMLElement, track = sec.querySelector('[data-hscroll-track]') as HTMLElement;
      if (!pin || !track) return;
      mm = g.matchMedia();
      mm.add('(min-width: 992px)', () => {
        const nav = document.querySelector('[data-nav]') as HTMLElement | null;
        const pinTop = () => Math.round(nav ? (nav.classList.contains('is-compact') ? nav.getBoundingClientRect().height : 60) : 0);
        sec.classList.add('is-pinned');
        document.documentElement.style.setProperty('--nav-pin', pinTop() + 'px');
        const dist = () => Math.max(0, track.scrollWidth - (innerWidth - track.getBoundingClientRect().left) + 40);
        const tw = g.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: pin, start: () => 'top ' + pinTop() + 'px', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1, onRefresh: () => document.documentElement.style.setProperty('--nav-pin', pinTop() + 'px') } });
        const intro = sec.querySelector('.hscroll__intro') as HTMLElement | null;
        const first = track.querySelector('.hcard');
        if (intro && first) g.to(intro, { opacity: 0, x: -60, ease: 'none', scrollTrigger: { trigger: first, containerAnimation: tw, start: 'left ' + (intro.getBoundingClientRect().right + 40) + 'px', end: 'left ' + (intro.getBoundingClientRect().left + 40) + 'px', scrub: true } });
        track.querySelectorAll('.hcard figure img').forEach((im) => g.fromTo(im, { xPercent: -6 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: im.closest('.hcard'), containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } }));
        return () => { sec.classList.remove('is-pinned'); g.set(track, { clearProps: 'transform' }); if (intro) g.set(intro, { clearProps: 'all' }); };
      });
      setTimeout(() => this.motion.refresh(), 300);
    });
    inject(DestroyRef).onDestroy(() => mm?.revert());
  }
}

/** [bbBooth] — playful photo-booth prints drop in. */
@Directive({ selector: '[bbBooth]' })
export class BbBooth {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion = inject(Motion);
  constructor() {
    let tw: any;
    afterNextRender(async () => {
      if (this.motion.reduced) return;
      await this.motion.load();
      tw = this.motion.gsap.from(this.el.nativeElement.querySelectorAll('.booth__pic'), { y: 80, opacity: 0, stagger: 0.12, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: this.el.nativeElement, start: 'top 80%' } });
    });
    inject(DestroyRef).onDestroy(() => { tw?.scrollTrigger?.kill(); tw?.kill(); });
  }
}

export const DIRECTIVES = [BbImg, BbReveal, BbMagnetic, BbParallax, BbHeroFx, BbHeaderLock, BbWa, BbLead, BbHscroll, BbBooth];
void isBrowser; void Renderer2;
