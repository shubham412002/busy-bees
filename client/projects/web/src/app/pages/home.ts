import { Component, ChangeDetectionStrategy, ElementRef, computed, inject, input, signal, afterNextRender, DestroyRef, effect } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DIRECTIVES } from '../core/directives';
import { Analytics, Lightbox, Motion, WhatsApp } from '../core/services';
import { Seo } from '../core/seo';
import { Site } from '../core/site';
import { fmtDate, lines, paras } from '../core/util';
import { UI } from '../shared/ui';
import { EnquiryForm } from '../shared/enquiry-form';

const FILTERS = [['all', 'All'], ['wedding', 'Weddings'], ['prewedding', 'Pre-wedding'], ['maternity', 'Maternity'], ['kids', 'Kids'], ['events', 'Events'], ['commercial', 'Commercial']];
const CTA: Record<string, [string, string, string]> = {
  wedding: ['Planning your wedding?', 'Check availability', 'Wedding'], prewedding: ["Let's plan your pre-wedding.", 'Plan your pre-wedding', 'Pre-Wedding'],
  maternity: ['Capture this chapter.', 'Capture this chapter', 'Maternity'], kids: ['Little ones grow fast.', 'Book a kids shoot', 'Newborn & Kids'],
  events: ['Celebrating something?', 'Check availability', 'Events'], commercial: ['Plan your next shoot.', 'Plan your next shoot', 'Commercial'],
  all: ['Every story starts with a conversation.', 'Plan your story', '']
};
const VARIANTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PANIMS = ['up', 'left', 'curtain', 'scale'];

@Component({
  selector: 'bb-home', imports: [RouterLink, DIRECTIVES, UI, EnquiryForm], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html'
})
export class Home {
  readonly data = input<any>();
  readonly site = inject(Site);
  private seo = inject(Seo);
  private wa = inject(WhatsApp);
  private an = inject(Analytics);
  private lb = inject(Lightbox);
  private motion = inject(Motion);
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly filters = FILTERS;
  readonly panims = PANIMS;
  readonly lines = lines; readonly paras = paras; readonly fmtDate = fmtDate;

  readonly s = computed<any>(() => this.data()?.page?.sections || {});
  readonly sec = (k: string) => this.s()[k] || {};
  readonly reviews = computed<any[]>(() => this.data()?.reviews || []);
  readonly quotes = computed(() => this.reviews().filter((r) => r.text).slice(0, 5));
  readonly posts = computed<any[]>(() => this.data()?.posts || []);
  readonly films = computed<any[]>(() => this.data()?.films || []);
  readonly filmCats = computed<any[]>(() => this.data()?.filmCats || []);
  readonly marquee = computed(() => { const w = String(this.sec('booth').marquee || 'Say cheese, Strike a pose, One more, Props on').split(',').map((x) => x.trim()).filter(Boolean); return [...w, ...w].join(' ✦ ') + ' ✦ '; });

  /* portfolio filter */
  readonly filter = signal('all');
  readonly phase = signal<'idle' | 'out' | 'in'>('idle');
  readonly applied = signal('all');
  readonly items = computed<any[]>(() => (this.sec('stories').items || []).map((it: any, i: number) => ({ ...it, v: VARIANTS[i % VARIANTS.length] })));
  readonly visibleCount = computed(() => this.items().filter((it) => this.matches(it, this.applied())).length);
  readonly ctx = computed(() => CTA[this.filter()] || CTA['all']);

  /* services hover */
  readonly svc = signal(0);
  /* experience */
  readonly step = signal(0);
  readonly prev = signal(-1);
  /* testimonials */
  readonly q = signal(0);

  constructor() {
    effect(() => {
      const d = this.data(); if (!d) return;
      const p = d.page || {};
      this.seo.set({ path: '/', title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || this.sec('hero').image,
        schema: [{ '@type': 'FAQPage', mainEntity: (this.sec('faq').items || []).map((x: any) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) },
          { '@type': 'WebPage', url: 'https://busybeestudio.in/', name: p.seo?.title },
          ...(d.films || []).map((f: any) => this.seo.video(f))] });
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      // experience steps: activate the step crossing the middle of the screen
      const steps = Array.from(this.el.nativeElement.querySelectorAll('.step')) as HTMLElement[];
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const n = +(e.target.getAttribute('data-step') || 0); if (n !== this.step()) { this.prev.set(this.step()); this.step.set(n); } } }), { rootMargin: '-45% 0px -45% 0px' });
      steps.forEach((s) => io.observe(s));
      // services: while scrolling, the pinned photo follows the row crossing the middle of the screen (hover also switches it)
      const svcLinks = Array.from(this.el.nativeElement.querySelectorAll('.services__list .svc')) as HTMLElement[];
      const sio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) this.svc.set(svcLinks.indexOf(e.target as HTMLElement)); }), { rootMargin: '-45% 0px -45% 0px' });
      svcLinks.forEach((l) => sio.observe(l));
      // testimonials auto-rotate while visible
      let timer: any = null;
      const sec = this.el.nativeElement.querySelector('#testimonials');
      const start = () => { if (this.motion.reduced) return; clearInterval(timer); timer = setInterval(() => this.go(1), 7000); };
      const vio = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : clearInterval(timer)));
      if (sec) { vio.observe(sec); sec.addEventListener('mouseenter', () => clearInterval(timer)); sec.addEventListener('mouseleave', start); }
      this.restart = start;
      destroy.onDestroy(() => { io.disconnect(); vio.disconnect(); sio.disconnect(); clearInterval(timer); });
    });
  }
  private restart = () => {};

  matches(it: any, f: string) { return f === 'all' || (it.cats || []).includes(f); }
  setFilter(f: string) {
    if (f === this.filter() || this.phase() !== 'idle') return;
    this.filter.set(f);
    this.an.track('portfolio_filter', { category: f });
    this.phase.set('out');
    setTimeout(() => {
      this.applied.set(f); this.phase.set('in');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.phase.set('idle');
        this.el.nativeElement.querySelectorAll('.project:not(.is-gone)').forEach((p: Element) => { p.classList.add('is-in'); p.querySelectorAll('[data-anim]').forEach((m) => m.classList.add('is-shown')); });
        setTimeout(() => this.motion.refresh(), 900);
      }));
      const sec = this.el.nativeElement.querySelector('#stories') as HTMLElement;
      if (sec && sec.getBoundingClientRect().top < -200) { const pj = this.el.nativeElement.querySelector('[data-projects]') as HTMLElement | null; if (pj) this.motion.scrollTo(pj, -140); }
    }, this.motion.reduced ? 0 : 420);
  }
  selectService(name: string) { this.wa.service.set(name); this.an.track('service_select', { service: name }); }
  go(d: number) { const n = this.quotes().length || 1; this.q.set((this.q() + d + n) % n); }
  goManual(d: number) { this.go(d); this.restart(); }
  private tx: number | null = null;
  ts(e: TouchEvent) { this.tx = e.touches[0].clientX; }
  te(e: TouchEvent) { if (this.tx === null) return; const dx = e.changedTouches[0].clientX - this.tx; if (Math.abs(dx) > 50) this.goManual(dx < 0 ? 1 : -1); this.tx = null; }
  openBts(i: number) { const it = this.sec('bts').items || []; this.lb.openImages(it.map((x: any) => ({ url: x.image, alt: x.alt })), i); }
  track(name: string, label = '') { this.an.track(name, { label }); }
}
