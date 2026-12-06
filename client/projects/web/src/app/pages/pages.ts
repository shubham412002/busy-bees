import { Component, ChangeDetectionStrategy, computed, effect, inject, input, signal, RESPONSE_INIT } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DIRECTIVES } from '../core/directives';
import { Seo } from '../core/seo';
import { Site } from '../core/site';
import { Analytics } from '../core/services';
import { catPath, fmtDate, lines, paras } from '../core/util';
import { UI } from '../shared/ui';
import { EnquiryForm } from '../shared/enquiry-form';

const HOME = { label: 'Home', href: '/' };
const ORIGIN = 'https://busybeestudio.in';
/* ======================================================================
   404
   ====================================================================== */
@Component({
  selector: 'bb-not-found', imports: [RouterLink, UI], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<bb-page-hero eyebrow="404" title="Lost the *frame.*" sub="This page doesn't exist — but plenty of beautiful stories do." [image]="img()" />
  <section class="intro-strip"><p><a routerLink="/" class="btn btn--dark">Back to home</a> <a routerLink="/photography/wedding/" class="btn btn--ghost-dark">See weddings</a></p></section>`
})
export class NotFound {
  private seo = inject(Seo);
  private site = inject(Site);
  private res = inject(RESPONSE_INIT, { optional: true });
  readonly img = computed(() => this.site.settings().ogImage || '');
  constructor() {
    if (this.res) this.res.status = 404;
    this.seo.set({ path: '/404', title: 'Page not found | Busy Bee Studio', description: 'This page could not be found.', noindex: true });
    inject(Analytics).track('page_not_found');
  }
}

const plain = (s = '') => String(s || '').replace(/\*/g, '').replace(/\s*\n\s*/g, ' ');

/* ======================================================================
   About Us
   ====================================================================== */
@Component({
  selector: 'bb-about', imports: [RouterLink, DIRECTIVES, UI], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = data()?.page || {}; @let h = p.hero || {}; @let s = p.sections || {};
  <bb-page-hero [eyebrow]="h.eyebrow" [title]="h.title" [sub]="h.sub" [image]="h.image" [mobileImage]="h.mobileImage" [video]="h.video" [crumbs]="crumbs" />
  <section class="prose-split"><div class="prose-split__grid">
    <div><p class="eyebrow">{{ s.story?.eyebrow }}</p><h2 class="display" bbReveal><bb-lines [text]="s.story?.title" /></h2></div>
    <div class="prose" data-reveal bbReveal><p class="lead-p">{{ s.story?.lead }}</p>@for (x of paras(s.story?.text); track $index) { <p>{{ x }}</p> }</div>
  </div></section>
  <section class="about-feature">
    <figure class="media about-feature__img" data-anim="curtain" bbReveal><img [bbImg]="s.feature?.image" alt="Busy Bee Studio wedding moment"></figure>
    <div class="about-feature__txt">
      <p class="eyebrow eyebrow--light">{{ s.feature?.eyebrow }}</p>
      <h2 class="display display--light">@for (l of lines(s.feature?.title); track $index) { <span [innerHTML]="l"></span> }</h2>
      @for (x of paras(s.feature?.text); track $index) { <p data-reveal bbReveal>{{ x }}</p> }
    </div>
  </section>
  <section class="about-cards">
    @for (c of s.cards?.items || []; track $index) {
      <article class="acard"><figure class="media" [attr.data-anim]="['up','scale','curtain'][$index % 3]" bbReveal><img [bbImg]="c.image" [attr.alt]="c.title"></figure><h3>{{ c.title }}</h3><p>{{ c.text }}</p></article>
    }
  </section>
  <bb-reviews [reviews]="reviews()" />
  <section class="location" id="location"><div class="location__grid">
    <div><p class="eyebrow eyebrow--light">Visit the studio</p><h2 class="display display--light"><span>{{ site.address().line2 }}</span></h2>
      <div class="location__info"><address>{{ site.address().line1 }},<br>{{ site.address().line2 }},<br>{{ site.address().city }} {{ site.address().postal }}</address>
      <ul class="location__links"><li><a [href]="'tel:' + site.settings().phoneHref" data-track="phone_click">{{ site.settings().phone }}</a></li><li><a [href]="site.mapLink()" target="_blank" rel="noopener" data-track="map_click">Get directions ↗</a></li></ul></div></div>
    <bb-map /></div></section>
  <bb-cta-band [text]="s.cta?.text" [sub]="s.cta?.sub" [label]="s.cta?.label" [service]="s.cta?.service" />`
})
export class About {
  readonly data = input<any>();
  readonly site = inject(Site);
  private seo = inject(Seo);
  readonly lines = lines; readonly paras = paras;
  readonly crumbs = [HOME, { label: 'About Us', href: '/about-us/' }];
  readonly reviews = computed(() => this.data()?.reviews || []);
  constructor() {
    effect(() => { const p = this.data()?.page; if (!p) return;
      this.seo.set({ path: '/about-us/', title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || p.hero?.image, schema: [this.seo.crumbs(this.crumbs), { '@type': 'AboutPage', url: ORIGIN + '/about-us/', name: p.seo?.title }] }); });
  }
}

/* ======================================================================
   Photography category — gallery pages (Wedding, New Born/Kids/Maternity)
   and story listings (Pre Wedding, Commercial)
   ====================================================================== */
@Component({
  selector: 'bb-category', imports: [RouterLink, DIRECTIVES, UI], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = data()?.page || {}; @let h = p.hero || {}; @let s = p.sections || {};
  <bb-page-hero [eyebrow]="h.eyebrow" [title]="h.title" [sub]="h.sub" [image]="h.image" [mobileImage]="h.mobileImage" [video]="h.video" [crumbs]="crumbs()" />
  @if (s.intro?.text) { <section class="intro-strip"><p data-reveal bbReveal>{{ s.intro.text }}</p></section> }
  @if (mode() === 'gallery') {
    <section class="gallery-wrap"><bb-gallery [images]="images()" [alt]="data()?.title + ' photography by Busy Bee Studio'" /></section>
    @if (projects().length > 1) {
      <section class="pgrid">@for (x of projects(); track x.slug) { <a class="pcard" [routerLink]="base() + x.slug + '/'" data-cursor="Explore"><figure class="media" data-anim="up" bbReveal><img [bbImg]="x.cover" [attr.alt]="x.title"></figure><div class="pcard__meta"><h2>{{ x.title }}</h2><p>{{ x.story }}</p><span class="link-arrow">View story · {{ x.count }} photos <span>→</span></span></div></a> }</section>
    }
    @if (kind() === 'kids' && films().length) {
      <section class="films films--compact"><div class="section-head"><p class="eyebrow">Baby showers &amp; birthdays</p><h2 class="display" bbReveal><bb-lines text="Celebrations\n*on film.*" /></h2></div>
        <div class="films__grid">@for (f of films(); track f._id) { <bb-film [film]="f" /> }</div></section>
    }
  } @else {
    <section class="pgrid">
      @for (x of projects(); track x.slug; let i = $index) {
        <a class="pcard" [routerLink]="base() + x.slug + '/'" data-cursor="Explore">
          <figure class="media" [attr.data-anim]="['up','curtain','scale','left'][i % 4]" bbReveal><img [bbImg]="x.cover" [attr.alt]="x.title"></figure>
          <div class="pcard__meta"><span class="pcard__n">0{{ i + 1 }}</span><h2>{{ x.title }}</h2><p>{{ short(x.story) }}</p><span class="link-arrow">View story · {{ x.count }} photos <span>→</span></span></div>
        </a>
      }
    </section>
  }
  <bb-cta-band [text]="s.cta?.text" [sub]="s.cta?.sub" [label]="s.cta?.label" [service]="s.cta?.service" />`
})
export class Category {
  readonly data = input<any>();
  readonly kind = input<string>('wedding');
  private seo = inject(Seo);
  readonly mode = computed(() => (this.kind() === 'wedding' || this.kind() === 'kids' ? 'gallery' : 'list'));
  readonly projects = computed<any[]>(() => this.data()?.projects || []);
  readonly images = computed(() => this.projects().flatMap((p) => p.images || []));
  readonly films = computed<any[]>(() => this.data()?.films || []);
  readonly base = computed(() => `/photography/${catPath[this.kind()]}/`);
  readonly crumbs = computed(() => [HOME, { label: this.data()?.title || '', href: this.base() }]);
  short(s = '') { return s.length > 140 ? s.slice(0, 137) + '…' : s; }
  constructor() {
    effect(() => { const d = this.data(); if (!d) return; const p = d.page || {};
      const schema: any[] = [this.seo.crumbs(this.crumbs())];
      if (this.mode() === 'gallery') schema.push({ '@type': 'ImageGallery', url: ORIGIN + this.base(), name: d.title, image: this.images().slice(0, 12).map((i: any) => ({ '@type': 'ImageObject', contentUrl: this.seo.abs(i.url) })) });
      else schema.push({ '@type': 'CollectionPage', url: ORIGIN + this.base(), name: d.title, hasPart: this.projects().map((x) => ({ '@type': 'ImageGallery', name: x.title, url: ORIGIN + this.base() + x.slug + '/' })) });
      this.seo.set({ path: this.base(), title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || p.hero?.image, schema });
    });
  }
}

/* ======================================================================
   Project / story gallery page
   ====================================================================== */
@Component({
  selector: 'bb-project', imports: [RouterLink, DIRECTIVES, UI, NotFound], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (data()?.project; as p) {
  <bb-page-hero [eyebrow]="eyebrow()" [title]="p.title.replace('&', '*&*')" [sub]="p.story" [image]="p.hero" [crumbs]="crumbs()" />
  <section class="gallery-wrap"><bb-gallery [images]="p.images" [alt]="p.title" /></section>
  @if (data().next; as n) {
    <section class="next-proj"><a [routerLink]="base() + n.slug + '/'" class="next-proj__link" data-cursor="Explore">
      <span class="eyebrow">Next story</span><span class="next-proj__title">{{ n.title }} <span aria-hidden="true">→</span></span>
      <figure class="media next-proj__img" data-anim="fade" bbReveal><img [bbImg]="n.cover" [attr.alt]="n.title"></figure></a></section>
  }
  <bb-cta-band [text]="isPre() ? 'Let\\'s plan your pre-wedding.' : 'Plan your next shoot.'" [label]="isPre() ? 'Plan your pre-wedding' : 'Plan your shoot'" [service]="isPre() ? 'Pre-Wedding' : 'Commercial'" />
  } @else { <bb-not-found /> }`
})
export class ProjectPage {
  readonly data = input<any>();
  private seo = inject(Seo);
  readonly cat = computed(() => this.data()?.category || '');
  readonly isPre = computed(() => this.cat() === 'pre-wedding');
  readonly base = computed(() => `/photography/${catPath[this.cat()] || this.cat()}/`);
  readonly eyebrow = computed(() => (this.isPre() ? 'Pre-wedding story' : `${this.data()?.categoryTitle || ''}${this.data()?.project?.kind ? ' · ' + this.data().project.kind : ''}`));
  readonly crumbs = computed(() => [HOME, { label: this.data()?.categoryTitle || '', href: this.base() }, { label: this.data()?.project?.title || '', href: this.base() + (this.data()?.project?.slug || '') + '/' }]);
  constructor() {
    effect(() => { const p = this.data()?.project; if (!p) return;
      const path = this.base() + p.slug + '/';
      this.seo.set({ path, title: p.seo?.title || `${p.title} — ${this.isPre() ? 'Pre-Wedding Shoot' : (p.kind || 'Commercial') + ' Photography'} | Busy Bee Studio Mumbai`, description: p.seo?.description || p.story, image: p.seo?.ogImage || p.hero,
        schema: [this.seo.crumbs(this.crumbs()), { '@type': 'ImageGallery', url: ORIGIN + path, name: p.title, image: p.images.slice(0, 12).map((i: any) => ({ '@type': 'ImageObject', contentUrl: this.seo.abs(i.url) })) }] });
    });
  }
}

/* ======================================================================
   Films pages
   ====================================================================== */
@Component({
  selector: 'bb-films', imports: [RouterLink, DIRECTIVES, UI], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = data()?.page || {}; @let h = p.hero || {}; @let s = p.sections || {};
  <bb-page-hero [eyebrow]="h.eyebrow" [title]="h.title" [sub]="h.sub" [image]="h.image" [mobileImage]="h.mobileImage" [video]="h.video" [crumbs]="crumbs()" />
  <section class="films films--page">
    <div class="films__grid films__grid--feature">@for (f of data()?.pinned || []; track f._id) { <bb-film [film]="f" /> }</div>
    @if ((data()?.more || []).length) {
      <div class="section-head section-head--row films__more-head"><div><p class="eyebrow">More from our channel</p><h2 class="display display--sm" bbReveal><bb-lines text="Keep *watching.*" /></h2></div>
        @if (yt(); as y) { <a [href]="y.url" target="_blank" rel="noopener" class="link-arrow" data-track="youtube_click">Subscribe on YouTube <span>↗</span></a> }</div>
      <div class="films__grid">@for (f of data().more; track f._id) { <bb-film [film]="f" /> }</div>
    }
  </section>
  <section class="films__switch">@for (o of data()?.others || []; track o.key) { <a [routerLink]="'/' + o.key + '/'" class="films__cat"><span>{{ o.title }}</span><small>{{ o.count }} films →</small></a> }</section>
  <bb-cta-band [text]="s.cta?.text || 'Want a film like this?'" [sub]="s.cta?.sub" [label]="s.cta?.label || 'Check availability'" [service]="s.cta?.service || 'Wedding Films'" />`
})
export class Films {
  readonly data = input<any>();
  private seo = inject(Seo);
  private site = inject(Site);
  readonly yt = computed(() => (this.site.social() || []).find((x: any) => x.icon === 'youtube'));
  readonly crumbs = computed(() => [HOME, { label: 'Films', href: '/highlights/' }, { label: this.data()?.title || '', href: '/' + (this.data()?.key || '') + '/' }]);
  constructor() {
    effect(() => { const d = this.data(); if (!d) return; const p = d.page || {}; const all = [...(d.pinned || []), ...(d.more || [])];
      this.seo.set({ path: '/' + d.key + '/', title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || p.hero?.image,
        schema: [this.seo.crumbs(this.crumbs()), { '@type': 'ItemList', name: d.title, numberOfItems: all.length, itemListElement: all.slice(0, 40).map((x: any, i: number) => ({ '@type': 'ListItem', position: i + 1, item: this.seo.video(x) })) }] });
    });
  }
}

/* ======================================================================
   Blog list + post
   ====================================================================== */
@Component({
  selector: 'bb-blog', imports: [RouterLink, DIRECTIVES, UI], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = data()?.page || {}; @let h = p.hero || {}; @let s = p.sections || {};
  <bb-page-hero [eyebrow]="h.eyebrow" [title]="h.title" [sub]="h.sub" [image]="h.image" [mobileImage]="h.mobileImage" [video]="h.video" [crumbs]="crumbs" />
  <section class="blog-list">
    <div class="blog-filter" role="group" aria-label="Filter posts">@for (c of cats(); track c) { <button type="button" class="filter__btn" [class.is-active]="cat() === c" [attr.aria-pressed]="cat() === c" (click)="cat.set(c)">{{ c }}</button> }</div>
    <div class="journal__grid journal__grid--list">
      @for (x of posts(); track x.slug; let first = $first) {
        <article class="post" [class.post--lead]="first" [class.is-hidden]="cat() !== 'All' && x.category !== cat()" bbReveal><a [routerLink]="'/' + x.slug + '/'" data-cursor="Explore">
          <figure class="media" [attr.data-anim]="$index % 2 ? 'scale' : 'up'" bbReveal><img [bbImg]="x.cover" [attr.alt]="x.title"></figure>
          <div class="post__meta"><span>{{ x.category }}</span><time [attr.datetime]="x.date">{{ fmtDate(x.date) }}</time></div>
          <h2>{{ x.title }}</h2><p>{{ x.excerpt }}</p><span class="link-arrow">Read story <span>→</span></span></a></article>
      }
    </div>
  </section>
  <bb-cta-band [text]="s.cta?.text || 'Your story could be next.'" [sub]="s.cta?.sub" [label]="s.cta?.label || 'Start the conversation'" [service]="s.cta?.service" />`
})
export class Blog {
  readonly data = input<any>();
  private seo = inject(Seo);
  readonly fmtDate = fmtDate;
  readonly crumbs = [HOME, { label: 'Blog', href: '/blog/' }];
  readonly cat = signal('All');
  readonly posts = computed<any[]>(() => this.data()?.posts || []);
  readonly cats = computed(() => ['All', ...new Set(this.posts().map((p) => p.category))]);
  constructor() {
    effect(() => { const d = this.data(); if (!d) return; const p = d.page || {};
      this.seo.set({ path: '/blog/', title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || p.hero?.image,
        schema: [this.seo.crumbs(this.crumbs), { '@type': 'Blog', url: ORIGIN + '/blog/', name: 'Busy Bee Studio Blog', blogPost: this.posts().map((x) => ({ '@type': 'BlogPosting', headline: x.title, url: `${ORIGIN}/${x.slug}/`, datePublished: x.date })) }] });
    });
  }
}

@Component({
  selector: 'bb-post', imports: [RouterLink, DIRECTIVES, UI, NotFound], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (data()?.post; as p) {
  <bb-page-hero [eyebrow]="p.category + ' · ' + fmtDate(p.date)" [title]="p.title" [image]="p.cover" [crumbs]="crumbs()" />
  <article class="article">
    <div class="prose" data-reveal bbReveal [innerHTML]="p.bodyHtml"></div>
    <div class="article__share"><span>Share</span>
      <a [href]="'https://wa.me/?text=' + enc(p.title + ' — ' + url())" target="_blank" rel="noopener"><bb-icon name="whatsapp" /> WhatsApp</a>
      <a [href]="'https://www.facebook.com/sharer/sharer.php?u=' + enc(url())" target="_blank" rel="noopener"><bb-icon name="facebook" /> Facebook</a></div>
  </article>
  @if (data().gallery?.length) {
    <section class="gallery-wrap"><bb-gallery [images]="data().gallery" [alt]="p.title" />
      @if (data().galleryHref) { <p class="gallery-wrap__more"><a [routerLink]="data().galleryHref" class="link-arrow">See the full gallery <span>→</span></a></p> }</section>
  }
  @if (data().next; as n) {
    <section class="next-proj"><a [routerLink]="'/' + n.slug + '/'" class="next-proj__link" data-cursor="Explore"><span class="eyebrow">Next story</span><span class="next-proj__title">{{ n.title }} <span aria-hidden="true">→</span></span>
      <figure class="media next-proj__img" data-anim="fade" bbReveal><img [bbImg]="n.cover" [attr.alt]="n.title"></figure></a></section>
  }
  <bb-cta-band [text]="p.category === 'Commercial' ? 'Plan your next shoot.' : 'Let\\'s write your story.'" label="Start the conversation" [service]="p.category === 'Commercial' ? 'Commercial' : p.category" />
  } @else { <bb-not-found /> }`
})
export class PostPage {
  readonly data = input<any>();
  private seo = inject(Seo);
  readonly fmtDate = fmtDate;
  readonly enc = encodeURIComponent;
  readonly url = computed(() => `${ORIGIN}/${this.data()?.post?.slug}/`);
  readonly crumbs = computed(() => [HOME, { label: 'Blog', href: '/blog/' }, { label: this.data()?.post?.title || '', href: '/' + (this.data()?.post?.slug || '') + '/' }]);
  constructor() {
    effect(() => { const p = this.data()?.post; if (!p) return;
      this.seo.set({ path: '/' + p.slug + '/', type: 'article', title: p.seo?.title || `${p.title} | Busy Bee Studio Blog`, description: p.seo?.description || p.excerpt, image: p.seo?.ogImage || p.cover,
        schema: [this.seo.crumbs(this.crumbs()), { '@type': 'BlogPosting', headline: p.title, datePublished: p.date, dateModified: p.updatedAt || p.date, image: this.seo.abs(p.cover), url: this.url(), mainEntityOfPage: this.url(), author: { '@id': ORIGIN + '/#business' }, publisher: { '@id': ORIGIN + '/#business' } }] });
    });
  }
}

/* ======================================================================
   Contact
   ====================================================================== */
@Component({
  selector: 'bb-contact', imports: [DIRECTIVES, UI, EnquiryForm], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let p = data() || {}; @let h = p.hero || {}; @let s = p.sections || {};
  <bb-page-hero [eyebrow]="h.eyebrow" [title]="h.title" [sub]="h.sub" [image]="h.image" [mobileImage]="h.mobileImage" [video]="h.video" [crumbs]="crumbs" />
  <section class="contact"><div class="contact__grid">
    <aside class="contact__info">
      <div class="cinfo" data-anim="up" bbReveal><span class="cinfo__ic"><bb-icon name="phone" /></span><div><p class="cinfo__h">Call / WhatsApp</p><a [href]="'tel:' + site.settings().phoneHref" data-track="phone_click">{{ site.settings().phone }}</a><a bbWa="photography" data-track-label="contact_info">Chat on WhatsApp →</a></div></div>
      <div class="cinfo" data-anim="up" bbReveal><span class="cinfo__ic"><bb-icon name="mail" /></span><div><p class="cinfo__h">Email</p>@for (e of site.emails(); track e) { <a [href]="'mailto:' + e" data-track="email_click">{{ e }}</a> }</div></div>
      <div class="cinfo" data-anim="up" bbReveal><span class="cinfo__ic"><bb-icon name="pin" /></span><div><p class="cinfo__h">Address</p><address>{{ site.address().full || (site.address().line1 + ', ' + site.address().line2 + ', ' + site.address().city + ' ' + site.address().postal) }}</address><a [href]="site.mapLink()" target="_blank" rel="noopener" data-track="map_click">Get directions ↗</a></div></div>
      <div class="cinfo" data-anim="up" bbReveal><span class="cinfo__ic"><bb-icon name="clock" /></span><div><p class="cinfo__h">Studio hours</p>@for (x of site.hours(); track $index) { <p>{{ x.days }}: {{ x.time }}</p> }</div></div>
      <ul class="social social--dark" aria-label="Social media">@for (x of site.social(); track x.url) { <li><a [href]="x.url" target="_blank" rel="noopener" [attr.aria-label]="x.name" [attr.data-track]="x.icon + '_click'"><bb-icon [name]="x.icon" /><span>{{ x.name }}</span></a></li> }</ul>
    </aside>
    <div class="contact__form">
      <p class="eyebrow eyebrow--light">{{ s.form?.eyebrow || 'Fill up an enquiry' }}</p>
      <h2 class="display display--light display--sm">@for (l of lines(s.form?.title || 'Tell us about\n*your event.*'); track $index) { <span [innerHTML]="l"></span> }</h2>
      <bb-enquiry-form variant="full" idp="c" />
    </div>
  </div></section>
  <section class="contact-map"><bb-map /></section>`
})
export class Contact {
  readonly data = input<any>();
  readonly site = inject(Site);
  private seo = inject(Seo);
  readonly lines = lines;
  readonly crumbs = [HOME, { label: 'Contact Us', href: '/contact-us/' }];
  constructor() {
    effect(() => { const p = this.data(); if (!p) return;
      this.seo.set({ path: '/contact-us/', title: p.seo?.title, description: p.seo?.description, image: p.seo?.ogImage || p.hero?.image, schema: [this.seo.crumbs(this.crumbs), { '@type': 'ContactPage', url: ORIGIN + '/contact-us/', name: plain(p.hero?.title) }] }); });
  }
}

