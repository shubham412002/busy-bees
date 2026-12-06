import { Component, ChangeDetectionStrategy, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { DIRECTIVES } from '../core/directives';
import { Lightbox, Motion } from '../core/services';
import { Site } from '../core/site';
import { lines, oneLine, ytThumb } from '../core/util';

/* ---------------- SVG icons ---------------- */
const ICONS: Record<string, string> = {
  instagram: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor"/></svg>`,
  youtube: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4a20 20 0 0 0-2.2-.1c-2.2 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3Z"/></svg>`,
  vimeo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.9 7.3c-.1 1.9-1.4 4.5-4 7.8-2.6 3.4-4.8 5.1-6.6 5.1-1.1 0-2.1-1-2.8-3.1L7 11.6c-.6-2.1-1.2-3.1-1.8-3.1-.2 0-.7.3-1.6.9L2.7 8.3l3-2.6c1.3-1.2 2.3-1.8 3-1.8 1.6-.2 2.6.9 3 3.3.4 2.6.7 4.2.9 4.8.5 2.1 1 3.2 1.5 3.2.4 0 1.1-.7 1.9-2 .9-1.4 1.3-2.4 1.4-3.1.1-1.2-.3-1.8-1.4-1.8-.5 0-1 .1-1.5.3 1-3.3 2.9-4.9 5.7-4.8 2.1.1 3.1 1.4 2.9 4Z"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.9 8.5H3.8V20h3.1V8.5ZM5.3 3.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM20.2 13.4c0-3.1-1.6-5.1-4.3-5.1-1.5 0-2.5.8-2.9 1.6V8.5H10V20h3.1v-5.7c0-1.5.5-2.8 2.1-2.8 1.5 0 1.9 1.3 1.9 2.9V20h3.1v-6.6Z"/></svg>`,
  pinterest: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.3-5.4s-.3-.7-.3-1.7c0-1.6.9-2.7 2-2.7.9 0 1.4.7 1.4 1.6 0 1-.6 2.4-.9 3.7-.3 1.1.6 2 1.7 2 2 0 3.6-2.1 3.6-5.2 0-2.7-2-4.6-4.8-4.6-3.3 0-5.2 2.5-5.2 5 0 1 .4 2.1.9 2.7l.1.4-.3 1.3c0 .2-.2.3-.4.2-1.4-.7-2.3-2.7-2.3-4.4 0-3.6 2.6-6.9 7.5-6.9 3.9 0 7 2.8 7 6.6 0 3.9-2.5 7.1-5.9 7.1-1.2 0-2.3-.6-2.6-1.3l-.7 2.7c-.3 1-1 2.2-1.4 3A10 10 0 1 0 12 2Z"/></svg>`,
  x: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3H21l-7 8 8.2 10h-6.4l-5-6.1L5 21H1.8l7.5-8.6L1.5 3H8l4.5 5.6L17.8 3Zm-1.1 16h1.8L7.4 4.9H5.5L16.7 19Z"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.4-.1Z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 12l5 2v3a2 2 0 0 1-2 2A15 15 0 0 1 3 5a2 2 0 0 1 2-2Z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`
};

@Component({
  selector: 'bb-icon', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[innerHTML]': 'svg()', style: 'display:contents' }, template: ''
})
export class Icon {
  readonly name = input.required<string>();
  private san = inject(DomSanitizer);
  readonly svg = computed(() => this.san.bypassSecurityTrustHtml(ICONS[this.name()] || ''));
}

/* ---------------- Rich title lines (split-line reveal markup) ---------------- */
@Component({
  selector: 'bb-lines', changeDetection: ChangeDetectionStrategy.OnPush, host: { style: 'display:contents' },
  template: `@for (l of ls(); track $index) { <span class="split-line"><span [style.transition-delay.s]="$index * 0.09" [innerHTML]="l"></span></span> }`
})
export class Lines { readonly text = input(''); readonly ls = computed(() => lines(this.text())); }

@Component({ selector: 'bb-one', changeDetection: ChangeDetectionStrategy.OnPush, host: { style: 'display:contents' }, template: `<span [innerHTML]="h()"></span>` })
export class One { readonly text = input(''); readonly h = computed(() => oneLine(this.text())); }

/* ---------------- Breadcrumbs ---------------- */
@Component({
  selector: 'bb-crumbs', imports: [RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nav class="crumbs" aria-label="Breadcrumb"><ol>
    @for (c of items(); track c.href; let last = $last) { @if (last) { <li aria-current="page">{{ c.label }}</li> } @else { <li><a [routerLink]="c.href">{{ c.label }}</a></li> } }
  </ol></nav>`
})
export class Crumbs { readonly items = input<{ label: string; href: string }[]>([]); }

/* ---------------- Inner-page hero ---------------- */
@Component({
  selector: 'bb-page-hero', imports: [DIRECTIVES, Crumbs, One], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="phero" [class.phero--img]="!!image()" id="top" bbHeroFx>
    @if (image()) {
      <div class="phero__media" data-hero-media>
        <!-- Admin › Pages › Hero: optional portrait photo for phones and a muted background video (desktop) -->
        <picture>
          @if (mobileImage()) { <source media="(max-width: 767.98px)" [attr.srcset]="mobileImage()"> }
          <img [bbImg]="image()" [eager]="true" sizes="100vw" [attr.alt]="alt()">
        </picture>
        @if (video()) { <video class="phero__video" [src]="video()" [attr.poster]="image()" autoplay muted loop playsinline preload="metadata" aria-hidden="true"></video> }
      </div>
      <div class="hero__vignette" aria-hidden="true"></div><div class="hero__grain" aria-hidden="true"></div>
    }
    <div class="phero__content">
      @if (crumbs().length) { <bb-crumbs [items]="crumbs()" /> }
      @if (eyebrow()) { <p class="eyebrow eyebrow--light" data-hero-line>{{ eyebrow() }}</p> }
      <h1 class="phero__title"><span class="line"><span data-hero-line><bb-one [text]="title()" /></span></span></h1>
      @if (sub()) { <p class="phero__sub" data-hero-fade>{{ sub() }}</p> }
    </div>
  </section>`
})
export class PageHero {
  readonly eyebrow = input(''); readonly title = input(''); readonly sub = input('');
  readonly image = input(''); readonly alt = input(''); readonly crumbs = input<{ label: string; href: string }[]>([]);
  readonly mobileImage = input<string | undefined>(''); readonly video = input<string | undefined>('');
}

/* ---------------- CTA band ---------------- */
@Component({
  selector: 'bb-cta-band', imports: [DIRECTIVES, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="ctaband"><div class="ctaband__inner">
    <p class="ctaband__text" bbReveal><span class="split-line"><span>{{ text() }}</span></span></p>
    @if (sub()) { <p class="ctaband__sub" data-reveal bbReveal>{{ sub() }}</p> }
    <div class="ctaband__btns" data-reveal bbReveal>
      <a href="/contact-us/" class="btn btn--light btn-glitter" [bbLead]="service()" bbMagnetic data-track="context_cta_click" [attr.data-track-label]="label()">{{ label() }} <span class="btn__arrow">→</span></a>
      <a class="btn btn--line-light" [bbWa]="service() || 'photography'" data-track-label="ctaband"><bb-icon name="whatsapp" /> WhatsApp us</a>
    </div>
  </div></section>`
})
export class CtaBand { readonly text = input(''); readonly sub = input(''); readonly label = input('Start the conversation'); readonly service = input(''); }

/* ---------------- Film card ---------------- */
@Component({
  selector: 'bb-film', imports: [DIRECTIVES], changeDetection: ChangeDetectionStrategy.OnPush, host: { style: 'display:contents' },
  template: `<button class="film" type="button" data-cursor="Play" data-anim="up" bbReveal [attr.aria-label]="'Play film: ' + film().title + ' — ' + film().type" (click)="play()">
    <span class="film__thumb"><img [bbImg]="thumb()" [w]="480" [h]="360" alt=""></span>
    <span class="film__play" aria-hidden="true"></span>
    @if (isNew()) { <span class="film__new">New</span> }
    <span class="film__meta"><small>{{ film().type }}</small>{{ film().title }}</span>
  </button>`
})
export class FilmCard {
  readonly film = input.required<any>();
  private lb = inject(Lightbox);
  readonly thumb = computed(() => ytThumb(this.film().youtubeId));
  /** uploaded to YouTube in the last 45 days */
  readonly isNew = computed(() => { const d = this.film().publishedAt; return !!d && Date.now() - new Date(d).getTime() < 45 * 864e5; });
  play() { this.lb.openVideo(this.film().youtubeId, `${this.film().title} — ${this.film().type}`); (window as any).dataLayer?.push({ event: 'video_play', video: this.film().youtubeId }); }
}

/* ---------------- Masonry gallery + lightbox ---------------- */
const ANIMS = ['up', 'fade', 'scale', 'up', 'curtain', 'zoom'];
@Component({
  selector: 'bb-gallery', imports: [DIRECTIVES], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="gallery" data-gallery>
    @for (im of images(); track im.url + $index) {
      <figure class="gallery__item media" [attr.data-anim]="anim($index)" bbReveal data-cursor="View" tabindex="0" role="button"
        [attr.aria-label]="'View photo ' + ($index + 1) + ' of ' + images().length" (click)="open($index)" (keydown.enter)="open($index)" (keydown.space)="$event.preventDefault(); open($index)">
        <img [bbImg]="im.url" [attr.alt]="im.alt || alt() + ' — photograph ' + ($index + 1)" sizes="(max-width: 767px) 50vw, 33vw">
      </figure>
    }
  </div>`
})
export class Gallery {
  readonly images = input<{ url: string; alt?: string }[]>([]);
  readonly alt = input('Busy Bee Studio');
  private lb = inject(Lightbox);
  anim(i: number) { return ANIMS[i % ANIMS.length]; }
  open(i: number) { this.lb.openImages(this.images().map((x, n) => ({ url: x.url, alt: x.alt || `${this.alt()} — photograph ${n + 1}` })), i); }
}

/* ---------------- Google map ---------------- */
@Component({
  selector: 'bb-map', changeDetection: ChangeDetectionStrategy.OnPush, imports: [DIRECTIVES],
  template: `@if (src()) { <div class="gmap" data-anim="fade" bbReveal><iframe [title]="(site.settings().name || 'Busy Bee Studio') + ' on Google Maps'" [src]="safe()" width="600" height="450" style="border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div> }`
})
export class MapFrame {
  readonly site = inject(Site);
  private san = inject(DomSanitizer);
  readonly src = this.site.mapEmbed;
  readonly safe = computed(() => this.san.bypassSecurityTrustResourceUrl(this.src()));
}

/* ---------------- Reviews rail (video reviews when present, else written) ---------------- */
@Component({
  selector: 'bb-reviews', imports: [DIRECTIVES, Lines, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="reviews" id="reviews" aria-labelledby="reviews-title">
    <div class="section-head section-head--row">
      <div><p class="eyebrow">{{ eyebrow() }}</p><h2 class="display" id="reviews-title" bbReveal><bb-lines [text]="title()" /></h2></div>
      <div class="reviews__scores">
        @if (r().google?.value) { <a [href]="r().google.url" target="_blank" rel="noopener" class="score" data-track="review_platform_click" data-track-label="google"><b>{{ r().google.value }}</b><span>Google · {{ r().google.count }} reviews</span></a> }
        @if (r().wedmegood?.value) { <a [href]="r().wedmegood.url" target="_blank" rel="noopener" class="score" data-track="review_platform_click" data-track-label="wedmegood"><b>{{ r().wedmegood.value }}</b><span>WedMeGood · {{ r().wedmegood.count }} reviews</span></a> }
      </div>
    </div>
    <div class="reviews__rail" [class.reviews__rail--video]="videos().length" #rail tabindex="0" aria-label="Customer reviews — scroll sideways" (keydown.arrowright)="step(1)" (keydown.arrowleft)="step(-1)">
      @for (v of videos(); track $index) {
        <button class="rvid" type="button" data-cursor="Play" (click)="play(v)" [attr.aria-label]="'Play video review from ' + v.name">
          <span class="rvid__thumb"><img [bbImg]="v.poster || (v.youtubeId ? 'https://i.ytimg.com/vi/' + v.youtubeId + '/hqdefault.jpg' : '')" [w]="480" [h]="360" alt=""></span>
          <span class="film__play" aria-hidden="true"></span>
          <span class="rvid__meta"><b>{{ v.name }}</b>@if (v.event) {<small>{{ v.event }}</small>}@if (v.text) {<q>{{ v.text }}</q>}</span>
        </button>
      }
      @for (x of written(); track $index) {
        <figure class="rcard" data-anim="up" bbReveal>
          <div class="rcard__stars" [attr.aria-label]="x.rating + ' star review'">{{ stars(x.rating) }}</div>
          <blockquote>“{{ x.text }}”</blockquote>
          <figcaption><b>{{ x.name }}</b><small>via {{ x.source }}</small></figcaption>
        </figure>
      }
    </div>
    <div class="reviews__foot">
      <button class="rail-btn" type="button" (click)="step(-1)" aria-label="Previous reviews">←</button>
      <button class="rail-btn" type="button" (click)="step(1)" aria-label="Next reviews">→</button>
      <p>{{ videos().length ? 'Real couples, real words.' : note() }} <a class="link-underline" bbWa="video review" data-track-label="share_review">Worked with us? Send us yours →</a></p>
    </div>
  </section>`
})
export class ReviewRail {
  readonly reviews = input<any[]>([]);
  readonly eyebrow = input('Customer reviews'); readonly title = input('In their\n*own words.*'); readonly note = input('Video reviews from our couples are coming soon.');
  readonly site = inject(Site);
  private lb = inject(Lightbox);
  private motion = inject(Motion);
  readonly rail = viewChild<ElementRef<HTMLElement>>('rail');
  readonly r = computed(() => this.site.settings().ratings || {});
  readonly videos = computed(() => this.reviews().filter((x) => x.youtubeId || x.videoUrl));
  readonly written = computed(() => this.reviews().filter((x) => !x.youtubeId && !x.videoUrl && x.text));
  stars(n = 5) { return '★'.repeat(Math.max(1, Math.min(5, n || 5))); }
  play(v: any) { v.youtubeId ? this.lb.openVideo(v.youtubeId, 'Video review — ' + v.name) : this.lb.openFile(v.videoUrl, 'Video review — ' + v.name); }
  step(d: number) { const el = this.rail()?.nativeElement; if (!el) return; const c = el.firstElementChild as HTMLElement | null; el.scrollBy({ left: d * ((c?.getBoundingClientRect().width || 300) + 20), behavior: this.motion.reduced ? 'auto' : 'smooth' }); }
}

/* ---------------- FAQ ---------------- */
@Component({
  selector: 'bb-faq', imports: [DIRECTIVES, Lines], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="faq" id="faq" aria-labelledby="faq-title"><div class="faq__grid">
    <div><p class="eyebrow">{{ data().eyebrow }}</p><h2 class="display" id="faq-title" bbReveal><bb-lines [text]="data().title" /></h2></div>
    <div class="faq__list">@for (q of data().items || []; track $index) { <details><summary>{{ q.q }}</summary><p>{{ q.a }}</p></details> }</div>
  </div></section>`
})
export class Faq { readonly data = input<any>({}); }

export const UI = [Icon, Lines, One, Crumbs, PageHero, CtaBand, FilmCard, Gallery, MapFrame, ReviewRail, Faq];
void signal;
