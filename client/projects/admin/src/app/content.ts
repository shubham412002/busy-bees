import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AdminApi, Auth, Toast, clone, fmt, move, slugify, thumb, ytId } from './core';
import { Fields, ImagesManager, MediaField } from './shared';

const STATUSES = ['new', 'contacted', 'quoted', 'booked', 'closed', 'spam'];

/* ======================================================================
   Enquiries (leads inbox)
   ====================================================================== */
@Component({
  selector: 'adm-enquiries', imports: [FormsModule],
  template: `<div class="page-head row"><h1>Enquiries</h1><span class="grow"></span>
    <input class="input input--sm" placeholder="Search name, phone, email…" [(ngModel)]="q" (ngModelChange)="load()">
    <select class="input input--sm" [(ngModel)]="status" (ngModelChange)="load()"><option value="">All statuses</option>@for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }</select>
    <button class="btn btn--sm" (click)="api.csv(status)">Export CSV</button></div>
  <div class="split">
    <section class="card card--flush">
      <table class="table table--click"><thead><tr><th>Received</th><th>Name</th><th>Event</th><th>Date</th><th>Status</th></tr></thead><tbody>
        @for (e of rows(); track e._id) {
          <tr [class.is-sel]="cur()?._id === e._id" (click)="cur.set(clone(e))"><td>{{ fmt(e.createdAt) }}</td><td><b>{{ e.name }} {{ e.lastName }}</b><br><small class="muted">{{ e.phone }}</small></td><td>{{ e.eventType }}</td><td>{{ e.date }}</td><td><span class="pill" [attr.data-s]="e.status">{{ e.status }}</span></td></tr>
        } @empty { <tr><td colspan="5" class="muted">No enquiries match.</td></tr> }
      </tbody></table>
    </section>
    @if (cur(); as e) {
      <section class="card detail">
        <div class="card__head"><h2>{{ e.name }} {{ e.lastName }}</h2><button class="icon-btn" (click)="cur.set(null)">✕</button></div>
        <dl class="dl">
          <dt>Phone</dt><dd><a [href]="'tel:' + e.phone">{{ e.phone }}</a> · <a [href]="wa(e)" target="_blank" rel="noopener">WhatsApp</a></dd>
          @if (e.email) { <dt>Email</dt><dd><a [href]="'mailto:' + e.email">{{ e.email }}</a></dd> }
          <dt>Event</dt><dd>{{ e.eventType }}</dd>
          @if (e.date) { <dt>Date</dt><dd>{{ e.date }}{{ e.endDate ? ' → ' + e.endDate : '' }}</dd> }
          @if (e.location) { <dt>Location</dt><dd>{{ e.location }}</dd> }
          @if (e.guests) { <dt>Guests</dt><dd>{{ e.guests }}</dd> }
          @if (e.story) { <dt>Details</dt><dd class="pre">{{ e.story }}</dd> }
          <dt>From</dt><dd><small>{{ e.form }} form · {{ e.page }}</small></dd>
          <dt>Received</dt><dd>{{ fmt(e.createdAt) }}</dd>
        </dl>
        <label class="fld__label">Status</label>
        <select class="input" [(ngModel)]="e.status">@for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }</select>
        <label class="fld__label">Private notes</label>
        <textarea class="input" rows="4" [(ngModel)]="e.notes" placeholder="Call notes, quote sent, follow-up date…"></textarea>
        <div class="row"><button class="btn btn--primary" (click)="save(e)">Save</button>
          <!-- Settings › Bookings › "Message when asking a happy client for a Google review" -->
          <a class="btn btn--sm" [href]="reviewWa(e)" target="_blank" rel="noopener" title="Opens WhatsApp with your review request message">★ Ask for a review</a>
          <span class="grow"></span><button class="btn btn--danger" (click)="del(e)">Delete</button></div>
      </section>
    }
  </div>`
})
export class Enquiries {
  readonly api = inject(AdminApi);
  private toast = inject(Toast);
  readonly rows = signal<any[]>([]);
  readonly cur = signal<any>(null);
  readonly statuses = STATUSES; readonly fmt = fmt; readonly clone = clone;
  q = ''; status = '';
  private settings: any = {};
  constructor() { this.load(); this.api.raw('GET', 'settings').then((s: any) => (this.settings = s || {})).catch(() => {}); }
  async load() { try { this.rows.set(await this.api.list('enquiries', { q: this.q, status: this.status })); } catch (e) { this.toast.err(e); } }
  private waTo(e: any, text: string) { return `https://wa.me/${String(e.phone).replace(/\D/g, '').replace(/^(?=\d{10}$)/, '91')}?text=${encodeURIComponent(text)}`; }
  wa(e: any) { return this.waTo(e, `Hi ${e.name}, thank you for contacting Busy Bee Studio about your ${e.eventType || 'event'}!`); }
  /** review request from Settings ({name} = first name, {link} = Google review link from Settings › Ratings) */
  reviewWa(e: any) {
    const link = this.settings?.ratings?.google?.url || '';
    const tpl = this.settings?.reviewMessage || 'Hi {name}, it was a joy capturing your day! If you loved working with Busy Bee Studio, a quick Google review would mean the world to us: {link}';
    return this.waTo(e, tpl.replace(/\{name\}/g, String(e.name || '').trim().split(/\s+/)[0] || 'there').replace(/\{link\}/g, link).trim());
  }
  async save(e: any) { try { await this.api.update('enquiries', e._id, { status: e.status, notes: e.notes }); this.toast.ok('Saved'); this.load(); } catch (x) { this.toast.err(x); } }
  async del(e: any) { if (!confirm('Delete this enquiry permanently?')) return; await this.api.remove('enquiries', e._id); this.cur.set(null); this.load(); this.toast.ok('Deleted'); }
}

/* ======================================================================
   Pages & sections (schema-driven)
   ====================================================================== */
@Component({
  selector: 'adm-pages', imports: [RouterLink],
  template: `<div class="page-head"><h1>Pages &amp; sections</h1><p class="muted">Edit the text, images, videos and SEO of every page. Galleries, films, reviews and posts have their own sections.</p></div>
  <div class="tiles">@for (p of pages(); track p.key) { <a class="tile" [routerLink]="['/pages', p.key]"><b>{{ p.label }}</b><small class="muted">{{ p.updatedAt ? 'Updated ' + fmt(p.updatedAt) : 'Not edited yet' }}</small></a> }</div>`
})
export class PagesList {
  private api = inject(AdminApi);
  readonly pages = signal<any[]>([]);
  readonly fmt = fmt;
  constructor() { this.api.list('pages').then((r) => this.pages.set(r)); }
}

const SEO_DEF = [{ key: 'title', label: 'SEO title (shown in Google)', type: 'text' }, { key: 'description', label: 'Meta description (150–160 characters)', type: 'textarea' }, { key: 'ogImage', label: 'Share image (WhatsApp / Facebook preview)', type: 'image' }];
const PUBLIC_PATH: Record<string, string> = { home: '/', about: '/about-us/', wedding: '/photography/wedding/', 'pre-wedding': '/photography/pre-wedding/', commercial: '/photography/commercial/', kids: '/photography/newborn-kids-maternity/', highlights: '/highlights/', 'wedding-teasers': '/wedding-teasers/', 'pre-wedding-films': '/pre-wedding-films/', 'miscellaneous-films': '/miscellaneous-films/', blog: '/blog/', contact: '/contact-us/' };

@Component({
  selector: 'adm-page-edit', imports: [RouterLink, Fields],
  template: `@if (doc(); as d) {
  <div class="page-head row sticky"><a routerLink="/pages" class="btn btn--sm btn--ghost">← Pages</a><h1>{{ d.def.label }}</h1><span class="grow"></span>
    <a [href]="path()" target="_blank" rel="noopener" class="btn btn--sm btn--ghost">Preview ↗</a>
    <button class="btn btn--primary" [disabled]="!dirty() || busy()" (click)="save()">{{ busy() ? 'Saving…' : dirty() ? 'Save changes' : 'Saved' }}</button></div>
  <section class="card"><h2>SEO</h2><adm-fields [defs]="seoDef" [data]="d.seo" (changed)="patch('seo', $event)" /></section>
  @for (sec of d.def.sections; track sec.id) {
    <section class="card">
      <h2>{{ sec.label }}</h2>
      <adm-fields [defs]="sec.fields" [data]="sec.id === 'hero' && d.key !== 'home' ? d.hero : d.sections[sec.id] || {}" (changed)="sec.id === 'hero' && d.key !== 'home' ? patch('hero', $event) : patchSection(sec.id, $event)" />
    </section>
  }
  }`
})
export class PageEdit {
  readonly key = input.required<string>();
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly doc = signal<any>(null);
  readonly dirty = signal(false);
  readonly busy = signal(false);
  readonly seoDef = SEO_DEF;
  readonly path = computed(() => PUBLIC_PATH[this.key()] || '/');
  constructor() { effect(() => { const k = this.key(); this.api.get('pages', k).then((d) => { d.sections ||= {}; d.hero ||= {}; d.seo ||= {}; this.doc.set(d); this.dirty.set(false); }).catch((e) => this.toast.err(e)); }); }
  patch(k: 'seo' | 'hero', v: any) { this.doc.set({ ...this.doc(), [k]: v }); this.dirty.set(true); }
  patchSection(id: string, v: any) { this.doc.set({ ...this.doc(), sections: { ...this.doc().sections, [id]: v } }); this.dirty.set(true); }
  async save() {
    this.busy.set(true);
    try { const d = this.doc(); await this.api.update('pages', d.key, { seo: d.seo, hero: d.hero, sections: d.sections }); this.dirty.set(false); this.toast.ok('Saved — the website is updated'); }
    catch (e) { this.toast.err(e); } finally { this.busy.set(false); }
  }
}

/* ======================================================================
   Galleries (projects)
   ====================================================================== */
const CATS = [['wedding', 'Wedding'], ['pre-wedding', 'Pre Wedding'], ['commercial', 'Commercial'], ['kids', "New Born, Kid's & Maternity"]];
const CAT_PATH: Record<string, string> = { wedding: 'wedding', 'pre-wedding': 'pre-wedding', commercial: 'commercial', kids: 'newborn-kids-maternity' };

@Component({
  selector: 'adm-galleries', imports: [RouterLink],
  template: `<div class="page-head row"><h1>Galleries</h1><span class="grow"></span><button class="btn btn--primary" (click)="create()">+ New gallery</button></div>
  <div class="tabs">@for (c of cats; track c[0]) { <button [class.is-active]="cat() === c[0]" (click)="cat.set(c[0]); load()">{{ c[1] }}</button> }</div>
  <p class="muted">Wedding and New Born/Kids pages show every photo from their galleries in one big gallery. Pre Wedding and Commercial show each gallery as a story. Use ↑ ↓ to set the order.</p>
  <div class="glist">
    @for (p of rows(); track p._id; let i = $index) {
      <div class="gitem">
        <img [src]="t(p.cover || p.images[0]?.url)" (error)="$any($event.target).src = p.cover || p.images[0]?.url" alt="">
        <div class="gitem__txt"><a [routerLink]="['/galleries', p._id]"><b>{{ p.title }}</b></a><small class="muted">{{ p.images.length }} photos · /{{ p.slug }}/ {{ p.published ? '' : '· hidden' }}</small></div>
        <button class="icon-btn" (click)="shift(i, -1)">↑</button><button class="icon-btn" (click)="shift(i, 1)">↓</button>
        <a class="btn btn--sm" [routerLink]="['/galleries', p._id]">Edit</a>
      </div>
    } @empty { <p class="muted">No galleries in this category yet.</p> }
  </div>`
})
export class Galleries {
  private api = inject(AdminApi);
  private router = inject(Router);
  private toast = inject(Toast);
  readonly cats = CATS;
  readonly cat = signal(sessionStorage.getItem('adm_cat') || 'wedding');
  readonly rows = signal<any[]>([]);
  readonly t = thumb;
  constructor() { this.load(); }
  async load() { sessionStorage.setItem('adm_cat', this.cat()); this.rows.set(await this.api.list('projects', { category: this.cat() })); }
  async shift(i: number, d: number) { const a = move(this.rows(), i, d); this.rows.set(a); await this.api.reorder('projects', a.map((x) => x._id)); }
  async create() {
    const title = prompt('Gallery title (e.g. "Riya & Purav")'); if (!title) return;
    try { const p = await this.api.create('projects', { category: this.cat(), title, slug: slugify(title), images: [] }); this.router.navigate(['/galleries', p._id]); } catch (e) { this.toast.err(e); }
  }
}

@Component({
  selector: 'adm-gallery-edit', imports: [FormsModule, RouterLink, MediaField, ImagesManager],
  template: `@if (p(); as g) {
  <div class="page-head row sticky"><a routerLink="/galleries" class="btn btn--sm btn--ghost">← Galleries</a><h1>{{ g.title }}</h1><span class="grow"></span>
    <a [href]="url()" target="_blank" rel="noopener" class="btn btn--sm btn--ghost">View ↗</a>
    <button class="btn btn--danger btn--sm" (click)="del()">Delete</button>
    <button class="btn btn--primary" [disabled]="busy()" (click)="save()">{{ busy() ? 'Saving…' : 'Save' }}</button></div>
  <section class="card grid2">
    <div class="fld"><label class="fld__label">Title</label><input class="input" [(ngModel)]="g.title" (ngModelChange)="touch()"></div>
    <div class="fld"><label class="fld__label">URL slug</label><input class="input" [(ngModel)]="g.slug" (ngModelChange)="touch()"><small class="muted">{{ url() }}</small></div>
    <div class="fld"><label class="fld__label">Category</label><select class="input" [(ngModel)]="g.category" (ngModelChange)="touch()">@for (c of cats; track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }</select></div>
    <div class="fld"><label class="fld__label">Type label (commercial, e.g. "Jewellery")</label><input class="input" [(ngModel)]="g.kind" (ngModelChange)="touch()"></div>
    <div class="fld fld--wide"><label class="fld__label">Story</label><textarea class="input" rows="4" [(ngModel)]="g.story" (ngModelChange)="touch()"></textarea></div>
    <div class="fld"><label class="fld__label">Cover image (cards)</label><adm-media-field [(value)]="g.cover" (valueChange)="touch()" /></div>
    <div class="fld"><label class="fld__label">Hero image (top of page)</label><adm-media-field [(value)]="g.hero" (valueChange)="touch()" /></div>
    <div class="fld"><label class="switch-row"><input type="checkbox" [(ngModel)]="g.published" (ngModelChange)="touch()"> Published (visible on the website)</label></div>
  </section>
  <section class="card"><adm-images [(images)]="g.images" (imagesChange)="touch()" (cover)="g.cover = $event; touch()" /></section>
  <section class="card grid2"><h2 class="fld--wide">SEO (optional)</h2>
    <div class="fld"><label class="fld__label">SEO title</label><input class="input" [(ngModel)]="g.seo.title" (ngModelChange)="touch()"></div>
    <div class="fld"><label class="fld__label">Meta description</label><input class="input" [(ngModel)]="g.seo.description" (ngModelChange)="touch()"></div>
  </section>
  }`
})
export class GalleryEdit {
  readonly id = input.required<string>();
  private api = inject(AdminApi);
  private toast = inject(Toast);
  private router = inject(Router);
  readonly p = signal<any>(null);
  readonly busy = signal(false);
  readonly cats = CATS;
  readonly url = computed(() => { const g = this.p(); return !g ? '' : g.category === 'wedding' || g.category === 'kids' ? `/photography/${CAT_PATH[g.category]}/` : `/photography/${CAT_PATH[g.category]}/${g.slug}/`; });
  constructor() { effect(() => { this.api.get('projects', this.id()).then((d) => { d.seo ||= {}; this.p.set(d); }); }); }
  touch() { this.p.set({ ...this.p() }); }
  async save() { this.busy.set(true); try { const g = this.p(); this.p.set({ ...(await this.api.update('projects', g._id, g)), seo: g.seo || {} }); this.toast.ok('Gallery saved'); } catch (e) { this.toast.err(e); } finally { this.busy.set(false); } }
  async del() { if (!confirm('Delete this gallery? The photos stay in the media library.')) return; await this.api.remove('projects', this.p()._id); this.router.navigate(['/galleries']); }
}

/* ======================================================================
   Films
   ====================================================================== */
@Component({
  selector: 'adm-films', imports: [FormsModule, DatePipe],
  template: `<div class="page-head"><h1>Films</h1><p class="muted">New videos on your YouTube channel are added here automatically. Videos YouTube won't play on other websites are hidden from the site for you.</p></div>
  <section class="card yt-sync">
    <div class="yt-sync__info">
      <span class="yt-sync__logo" aria-hidden="true">▶</span>
      <div>
        <b>YouTube channel sync</b>
        <p class="muted">
          @if (yt(); as y) {
            Auto-sync {{ y.autoSyncHours ? 'every ' + y.autoSyncHours + ' h' : 'is off' }} · {{ y.apiKey ? 'whole channel (API key)' : 'latest 15 uploads (RSS)' }}
            @if (y.last; as l) { · last run {{ l.at | date: 'd MMM, h:mm a' }} — @if (l.ok) { {{ l.added }} new, {{ l.hidden }} hidden } @else { <span class="err">{{ l.error }}</span> } }
          } @else { Loading… }
        </p>
      </div>
    </div>
    <div class="yt-sync__stats">
      <span class="pill pill--ok" title="Plays on the website">{{ count('ok') }} playing</span>
      <button class="pill pill--err" [class.is-on]="status() === 'hidden'" (click)="toggleHidden()" title="Show the hidden videos">{{ count('unavailable') + count('no-embed') }} hidden</button>
      <span class="pill" title="Not checked yet">{{ count('unknown') }} unchecked</span>
    </div>
    <div class="row">
      <button class="btn btn--sm" (click)="check()" [disabled]="busy()">{{ busy() === 'check' ? 'Checking…' : 'Check all videos' }}</button>
      <button class="btn btn--sm btn--primary" (click)="sync()" [disabled]="busy()">{{ busy() === 'sync' ? 'Syncing…' : 'Sync from YouTube now' }}</button>
    </div>
  </section>
  @if (status() !== 'hidden') {
    <div class="tabs">@for (c of cats(); track c[0]) { <button [class.is-active]="cat() === c[0]" (click)="cat.set(c[0]); load()">{{ c[1] }}</button> }</div>
    <section class="card add-row">
      <input class="input" placeholder="YouTube link or ID" [(ngModel)]="nf.youtubeId">
      <input class="input" placeholder="Couple / title (e.g. Riya & Purav)" [(ngModel)]="nf.title">
      <input class="input" placeholder="Type (Highlight, Teaser…)" [(ngModel)]="nf.type">
      <button class="btn btn--primary" (click)="add()" [disabled]="adding()">{{ adding() ? 'Checking video…' : '+ Add film' }}</button>
    </section>
  } @else {
    <p class="note">These videos are hidden from the website because YouTube says they are deleted, private, or not allowed to play on other websites. To bring one back, open it in YouTube Studio, make it Public and tick “Allow embedding”, then press <b>Check all videos</b>. Or remove it here.</p>
  }
  <div class="films-list">
    @for (f of rows(); track f._id; let i = $index) {
      <div class="film-row" [class.is-bad]="f.status === 'unavailable' || f.status === 'no-embed'">
        <span class="film-row__thumb">
          <img [src]="'https://i.ytimg.com/vi/' + f.youtubeId + '/mqdefault.jpg'" alt="" loading="lazy">
          @if (f.source === 'youtube') { <span class="film-row__new" title="Imported from your channel">auto</span> }
        </span>
        <input class="input input--sm" [(ngModel)]="f.title" (change)="save(f)" aria-label="Title">
        <input class="input input--sm" [(ngModel)]="f.type" (change)="save(f)" aria-label="Type">
        @if (status() === 'hidden') {
          <select class="input input--sm" [(ngModel)]="f.category" (change)="save(f)">@for (c of cats(); track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }</select>
          <span class="pill pill--err" [title]="f.statusReason || ''">{{ f.status === 'no-embed' ? 'Embedding off' : 'Unavailable' }}</span>
          @if (f.statusReason) { <small class="film-row__why">{{ f.statusReason }}@if (f.checkedAt) { · checked {{ f.checkedAt | date: 'd MMM, h:mm a' }} }</small> }
        } @else {
          <select class="input input--sm film-row__cat" [(ngModel)]="f.category" (change)="save(f, true)" title="Move to another films page">@for (c of cats(); track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }</select>
          <label class="chip" title="Pin to the top of the page"><input type="checkbox" [(ngModel)]="f.pinned" (change)="save(f)"><span>Top</span></label>
          <label class="chip" title="Show on the home page"><input type="checkbox" [(ngModel)]="f.featured" (change)="save(f)"><span>Home</span></label>
          <label class="chip"><input type="checkbox" [(ngModel)]="f.published" (change)="save(f)"><span>Visible</span></label>
        }
        <a class="icon-btn" [href]="'https://youtu.be/' + f.youtubeId" target="_blank" rel="noopener" title="Open on YouTube">▶</a>
        @if (status() !== 'hidden') { <button class="icon-btn" (click)="shift(i, -1)" title="Move up">↑</button><button class="icon-btn" (click)="shift(i, 1)" title="Move down">↓</button> }
        <button class="icon-btn icon-btn--danger" (click)="del(f)" title="Remove">✕</button>
      </div>
    } @empty { <p class="muted empty">{{ status() === 'hidden' ? 'Nothing hidden — every video plays.' : 'No films on this page yet.' }}</p> }
  </div>`
})
export class FilmsAdmin {
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly cats = signal<string[][]>([]);
  readonly cat = signal('highlights');
  readonly status = signal<'' | 'hidden'>('');
  readonly rows = signal<any[]>([]);
  readonly yt = signal<any>(null);
  readonly busy = signal<'' | 'sync' | 'check'>('');
  readonly adding = signal(false);
  nf: any = { youtubeId: '', title: '', type: '' };
  constructor() { this.api.schema().then((s) => this.cats.set(Object.entries(s.filmCats) as any)); this.load(); }
  count(k: string) { return this.yt()?.counts?.[k] || 0; }
  async load() {
    this.api.raw('GET', 'films/youtube').then((y) => this.yt.set(y)).catch(() => {});
    if (this.status() === 'hidden') {
      const [a, b] = await Promise.all([this.api.list('films', { status: 'unavailable' }), this.api.list('films', { status: 'no-embed' })]);
      this.rows.set([...a, ...b]);
    } else this.rows.set(await this.api.list('films', { category: this.cat() }));
  }
  toggleHidden() { this.status.set(this.status() === 'hidden' ? '' : 'hidden'); this.load(); }
  async sync() {
    this.busy.set('sync');
    try {
      const r: any = await this.api.raw('POST', 'films/youtube/sync');
      this.toast.ok(r.added.length ? `Added ${r.added.length} new video${r.added.length > 1 ? 's' : ''} from YouTube` : 'Up to date — no new videos on the channel');
      if (r.check?.hidden) this.toast.show(`${r.check.hidden} video(s) can't play and are hidden from the site`, 'err');
    } catch (e) { this.toast.err(e); }
    this.busy.set(''); this.load();
  }
  async check() {
    this.busy.set('check');
    try {
      const r: any = await this.api.raw('POST', 'films/youtube/check');
      if (r.warning) this.toast.err(r.warning);
      else this.toast.ok(`Checked ${r.checked} videos — ${r.ok} play, ${r.hidden} hidden` + (r.unknown ? `, ${r.unknown} couldn't be reached` : ''));
    } catch (e) { this.toast.err(e); }
    this.busy.set(''); this.load();
  }
  async add() {
    if (!ytId(this.nf.youtubeId)) return this.toast.show('Paste a valid YouTube link', 'err');
    if (!this.nf.title) return this.toast.show('Add a title', 'err');
    this.adding.set(true);
    try { await this.api.create('films', { ...this.nf, category: this.cat() }); this.nf = { youtubeId: '', title: '', type: '' }; this.load(); this.toast.ok('Film added'); } catch (e) { this.toast.err(e); }
    this.adding.set(false);
  }
  async save(f: any, reload = false) { try { await this.api.update('films', f._id, f); this.toast.ok('Saved'); if (reload) this.load(); } catch (e) { this.toast.err(e); } }
  async shift(i: number, d: number) { const a = move(this.rows(), i, d); this.rows.set(a); await this.api.reorder('films', a.map((x) => x._id)); }
  async del(f: any) { if (!confirm(`Remove "${f.title}"?`)) return; await this.api.remove('films', f._id); this.load(); }
}

/* ======================================================================
   Reviews & video reviews
   ====================================================================== */
@Component({
  selector: 'adm-reviews', imports: [FormsModule, MediaField],
  template: `<div class="page-head row"><h1>Reviews &amp; video reviews</h1><span class="grow"></span><button class="btn btn--primary" (click)="edit({ name: '', source: 'Google', text: '', rating: 5, featured: true, published: true })">+ Add review</button></div>
  <p class="muted">Add a YouTube link (or upload an MP4) to turn a review into a video review — the home page review slider switches to video cards automatically.</p>
  <div class="split">
    <section class="card card--flush">
      <table class="table table--click"><thead><tr><th></th><th>Name</th><th>Review</th><th>Source</th><th></th></tr></thead><tbody>
      @for (r of rows(); track r._id; let i = $index) {
        <tr [class.is-sel]="cur()?._id === r._id" (click)="edit(r)"><td>{{ r.youtubeId || r.videoUrl ? '▶' : '★' }}</td><td><b>{{ r.name }}</b></td><td class="clip">{{ r.text }}</td><td>{{ r.source }}</td>
          <td class="nowrap" (click)="$event.stopPropagation()"><button class="icon-btn" (click)="shift(i, -1)">↑</button><button class="icon-btn" (click)="shift(i, 1)">↓</button></td></tr>
      }
      </tbody></table>
    </section>
    @if (cur(); as r) {
      <section class="card detail">
        <div class="card__head"><h2>{{ r._id ? 'Edit review' : 'New review' }}</h2><button class="icon-btn" (click)="cur.set(null)">✕</button></div>
        <div class="fld"><label class="fld__label">Client name</label><input class="input" [(ngModel)]="r.name"></div>
        <div class="grid2">
          <div class="fld"><label class="fld__label">Source</label><select class="input" [(ngModel)]="r.source">@for (s of sources; track s) { <option>{{ s }}</option> }</select></div>
          <div class="fld"><label class="fld__label">Rating</label><select class="input" [(ngModel)]="r.rating">@for (n of [5,4,3,2,1]; track n) { <option [ngValue]="n">{{ n }} ★</option> }</select></div>
        </div>
        <div class="fld"><label class="fld__label">Event (optional, e.g. "Wedding, Dec 2025")</label><input class="input" [(ngModel)]="r.event"></div>
        <div class="fld"><label class="fld__label">Review text / quote</label><textarea class="input" rows="4" [(ngModel)]="r.text"></textarea></div>
        <div class="fld"><label class="fld__label">YouTube video review (link, Shorts OK)</label><input class="input" [(ngModel)]="r.youtubeId" placeholder="https://youtube.com/shorts/…"></div>
        <div class="fld"><label class="fld__label">…or uploaded video (MP4)</label><adm-media-field type="video" [(value)]="r.videoUrl" /></div>
        <div class="fld"><label class="fld__label">Poster image (optional)</label><adm-media-field [(value)]="r.poster" /></div>
        <div class="row"><label class="switch-row"><input type="checkbox" [(ngModel)]="r.featured"> Show on home page</label><label class="switch-row"><input type="checkbox" [(ngModel)]="r.published"> Published</label></div>
        <div class="row"><button class="btn btn--primary" (click)="save(r)">Save</button><span class="grow"></span>@if (r._id) { <button class="btn btn--danger" (click)="del(r)">Delete</button> }</div>
      </section>
    }
  </div>`
})
export class Reviews {
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly rows = signal<any[]>([]);
  readonly cur = signal<any>(null);
  readonly sources = ['Google', 'WedMeGood', 'WeddingWire', 'Instagram', 'Facebook', 'Direct'];
  constructor() { this.load(); }
  async load() { this.rows.set(await this.api.list('reviews')); }
  edit(r: any) { this.cur.set(clone(r)); }
  async save(r: any) {
    if (!r.name) return this.toast.show('Add the client name', 'err');
    if (r.youtubeId && !ytId(r.youtubeId)) return this.toast.show('That YouTube link is not valid', 'err');
    try { r._id ? await this.api.update('reviews', r._id, r) : await this.api.create('reviews', r); this.toast.ok('Review saved'); this.cur.set(null); this.load(); } catch (e) { this.toast.err(e); }
  }
  async shift(i: number, d: number) { const a = move(this.rows(), i, d); this.rows.set(a); await this.api.reorder('reviews', a.map((x) => x._id)); }
  async del(r: any) { if (!confirm('Delete this review?')) return; await this.api.remove('reviews', r._id); this.cur.set(null); this.load(); }
}

/* ======================================================================
   Blog
   ====================================================================== */
@Component({
  selector: 'adm-blog', imports: [RouterLink],
  template: `<div class="page-head row"><h1>Blog</h1><span class="grow"></span><a routerLink="/blog/new" class="btn btn--primary">+ New post</a></div>
  <section class="card card--flush"><table class="table"><thead><tr><th></th><th>Title</th><th>Category</th><th>Date</th><th></th></tr></thead><tbody>
    @for (p of rows(); track p._id) { <tr><td><img class="thumb" [src]="t(p.cover)" alt="" (error)="$any($event.target).style.visibility = 'hidden'"></td><td><a [routerLink]="['/blog', p._id]"><b>{{ p.title }}</b></a><br><small class="muted">/{{ p.slug }}/ {{ p.published ? '' : '· draft' }}</small></td><td>{{ p.category }}</td><td>{{ p.date }}</td><td><a [routerLink]="['/blog', p._id]" class="btn btn--sm">Edit</a></td></tr> }
  </tbody></table></section>`
})
export class BlogList {
  private api = inject(AdminApi);
  readonly rows = signal<any[]>([]);
  readonly t = thumb;
  constructor() { this.api.list('posts').then((r) => this.rows.set(r)); }
}

@Component({
  selector: 'adm-post-edit', imports: [FormsModule, RouterLink, MediaField, ImagesManager],
  template: `@if (p(); as x) {
  <div class="page-head row sticky"><a routerLink="/blog" class="btn btn--sm btn--ghost">← Blog</a><h1>{{ x.title || 'New post' }}</h1><span class="grow"></span>
    @if (x._id) { <a [href]="'/' + x.slug + '/'" target="_blank" rel="noopener" class="btn btn--sm btn--ghost">View ↗</a><button class="btn btn--danger btn--sm" (click)="del()">Delete</button> }
    <button class="btn btn--primary" [disabled]="busy()" (click)="save()">{{ busy() ? 'Saving…' : 'Save' }}</button></div>
  <section class="card grid2">
    <div class="fld fld--wide"><label class="fld__label">Title</label><input class="input" [(ngModel)]="x.title" (ngModelChange)="autoSlug()"></div>
    <div class="fld"><label class="fld__label">URL slug</label><input class="input" [(ngModel)]="x.slug" (ngModelChange)="slugTouched = true"><small class="muted">busybeestudio.in/{{ x.slug }}/</small></div>
    <div class="fld"><label class="fld__label">Date</label><input class="input" type="date" [(ngModel)]="x.date"></div>
    <div class="fld"><label class="fld__label">Category</label><input class="input" list="cats" [(ngModel)]="x.category"><datalist id="cats"><option>Wedding</option><option>Pre-Wedding</option><option>Commercial</option><option>Maternity</option><option>Events</option></datalist></div>
    <div class="fld"><label class="switch-row"><input type="checkbox" [(ngModel)]="x.published"> Published</label></div>
    <div class="fld fld--wide"><label class="fld__label">Excerpt (shown on cards & in Google)</label><textarea class="input" rows="2" [(ngModel)]="x.excerpt"></textarea></div>
    <div class="fld fld--wide"><label class="fld__label">Story</label><textarea class="input input--body" rows="14" [(ngModel)]="x.body"></textarea>
      <small class="muted">Blank line = new paragraph · start a paragraph with <code>&gt; </code> for a quote · <code>## </code> for a heading · *italic* · **bold**</small></div>
    <div class="fld"><label class="fld__label">Cover image</label><adm-media-field [(value)]="x.cover" /></div>
    <div class="fld"><label class="fld__label">Linked gallery (optional)</label>
      <select class="input" [ngModel]="linkKey()" (ngModelChange)="setLink($event)"><option value="">— none —</option>@for (g of galleries(); track g._id) { <option [value]="g.category + '/' + g.slug">{{ g.category }} · {{ g.title }}</option> }</select>
      <small class="muted">Shows the gallery's photos under the story and links to it.</small></div>
  </section>
  <section class="card"><h2>Extra photos for this post (optional)</h2><adm-images [(images)]="x.gallery" /></section>
  <section class="card grid2"><h2 class="fld--wide">SEO (optional)</h2>
    <div class="fld"><label class="fld__label">SEO title</label><input class="input" [(ngModel)]="x.seo.title"></div>
    <div class="fld"><label class="fld__label">Meta description</label><input class="input" [(ngModel)]="x.seo.description"></div>
  </section>
  }`
})
export class PostEdit {
  readonly id = input<string>('new');
  private api = inject(AdminApi);
  private toast = inject(Toast);
  private router = inject(Router);
  readonly p = signal<any>(null);
  readonly busy = signal(false);
  readonly galleries = signal<any[]>([]);
  slugTouched = false;
  readonly linkKey = computed(() => { const x = this.p(); return x?.project?.slug ? `${x.project.category}/${x.project.slug}` : ''; });
  constructor() {
    this.api.list('projects').then((r) => this.galleries.set(r));
    effect(() => {
      const id = this.id();
      if (!id || id === 'new') { this.p.set({ title: '', slug: '', category: 'Wedding', date: new Date().toISOString().slice(0, 10), excerpt: '', body: '', cover: '', gallery: [], published: true, seo: {}, project: {} }); this.slugTouched = false; return; }
      this.api.get('posts', id).then((d) => { d.seo ||= {}; d.gallery ||= []; d.project ||= {}; this.p.set(d); this.slugTouched = true; });
    });
  }
  autoSlug() { if (!this.slugTouched) this.p.update((x) => ({ ...x, slug: slugify(x.title) })); }
  setLink(v: string) { const [category, slug] = v ? v.split('/') : ['', '']; this.p.update((x) => ({ ...x, project: v ? { category, slug } : {} })); }
  async save() {
    const x = this.p(); if (!x.title) return this.toast.show('Add a title', 'err');
    this.busy.set(true);
    try {
      const saved = x._id ? await this.api.update('posts', x._id, x) : await this.api.create('posts', x);
      this.toast.ok('Post saved');
      if (!x._id) this.router.navigate(['/blog', saved._id]); else this.p.set({ ...saved, seo: saved.seo || {}, gallery: saved.gallery || [], project: saved.project || {} });
    } catch (e) { this.toast.err(e); } finally { this.busy.set(false); }
  }
  async del() { if (!confirm('Delete this post?')) return; await this.api.remove('posts', this.p()._id); this.router.navigate(['/blog']); }
}

/* ======================================================================
   Media library
   ====================================================================== */
@Component({
  selector: 'adm-media', imports: [FormsModule],
  template: `<div class="page-head row"><h1>Media library</h1><span class="grow"></span>
    <input class="input input--sm" placeholder="Search…" [(ngModel)]="q" (ngModelChange)="load()">
    <select class="input input--sm" [(ngModel)]="type" (ngModelChange)="load()"><option value="">All</option><option value="image">Images</option><option value="video">Videos</option></select>
    <label class="btn btn--primary">Upload<input type="file" hidden multiple accept="image/*,video/mp4,video/webm,video/quicktime" (change)="upload($any($event.target).files)"></label></div>
  <div class="drop" [class.is-over]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="$event.preventDefault(); over.set(false); upload($event.dataTransfer?.files)">
    Drop photos or videos here — photos are resized and converted to WebP automatically.
    @if (progress() > 0 && progress() < 100) { <div class="progress"><span [style.width.%]="progress()"></span></div> }
  </div>
  @if (auth.isAdmin()) {
    <section class="card row"><div class="grow"><b>Move images off the old WordPress site</b><br><small class="muted">Copies every photo still loading from busybeestudio.in/wp-content into this library and updates all pages, galleries and posts to use the local copies.</small></div>
      <button class="btn" [disabled]="importing()" (click)="importAll()">{{ importing() ? 'Importing… (this can take a few minutes)' : 'Import all remote images' }}</button></section>
  }
  <div class="media-grid">
    @for (m of rows(); track m._id) {
      <figure class="media-item">
        @if (m.type === 'image') { <img [src]="t(m.url)" (error)="$any($event.target).src = m.url" [alt]="m.alt" loading="lazy"> } @else { <video [src]="m.url" muted preload="metadata" controls></video> }
        <figcaption>
          <small class="clip" [title]="m.filename">{{ m.filename }}</small>
          <small class="muted">{{ m.width ? m.width + '×' + m.height + ' · ' : '' }}{{ kb(m.size) }}</small>
          <input class="input input--sm" [(ngModel)]="m.alt" (change)="alt(m)" placeholder="Alt text">
          <div class="row"><button class="btn btn--sm" (click)="copy(m.url)">Copy URL</button><button class="icon-btn icon-btn--danger" (click)="del(m)" title="Delete">✕</button></div>
        </figcaption>
      </figure>
    } @empty { <p class="muted">No uploads yet.</p> }
  </div>`
})
export class MediaAdmin {
  readonly auth = inject(Auth);
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly rows = signal<any[]>([]);
  readonly progress = signal(0);
  readonly over = signal(false);
  readonly importing = signal(false);
  readonly t = thumb;
  q = ''; type = '';
  constructor() { this.load(); }
  async load() { this.rows.set(await this.api.list('media', { q: this.q, type: this.type })); }
  kb(n = 0) { return n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
  async upload(fl?: FileList | null) {
    const files = Array.from(fl || []); if (!files.length) return;
    try { const r = await this.api.upload(files, (x) => this.progress.set(x)); this.progress.set(100); r.errors?.forEach((e: any) => this.toast.show(`${e.file}: ${e.error}`, 'err')); this.toast.ok(`Uploaded ${r.items.length}`); this.load(); }
    catch (e) { this.toast.err(e); }
  }
  async alt(m: any) { await this.api.update('media', m._id, { alt: m.alt }); this.toast.ok('Alt text saved'); }
  copy(u: string) { navigator.clipboard?.writeText(u); this.toast.ok('URL copied'); }
  async del(m: any) { if (!confirm('Delete this file? Pages still using it will show a broken image.')) return; await this.api.remove('media', m._id); this.load(); }
  async importAll() {
    if (!confirm('Import all remote images now?')) return;
    this.importing.set(true);
    try { const r: any = await this.api.raw('POST', 'media/import-all', {}); this.toast.ok(`Imported ${r.imported} images · updated ${r.documentsUpdated} documents`); r.errors?.slice(0, 3).forEach((e: string) => this.toast.show(e, 'err')); this.load(); }
    catch (e) { this.toast.err(e); } finally { this.importing.set(false); }
  }
}

/* ======================================================================
   Settings (schema-driven)
   ====================================================================== */
@Component({
  selector: 'adm-settings', imports: [Fields],
  template: `<div class="page-head row sticky"><h1>Settings</h1><span class="grow"></span><button class="btn btn--primary" [disabled]="!dirty() || !auth.isAdmin()" (click)="save()">{{ dirty() ? 'Save settings' : 'Saved' }}</button></div>
  @if (data(); as d) { @for (g of defs(); track g.id) { <section class="card"><h2>{{ g.label }}</h2><adm-fields [defs]="g.fields" [data]="d" (changed)="data.set($event); dirty.set(true)" /></section> } }`
})
export class Settings {
  readonly auth = inject(Auth);
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly defs = signal<any[]>([]);
  readonly data = signal<any>(null);
  readonly dirty = signal(false);
  constructor() { this.api.schema().then((s) => this.defs.set(s.settings)); this.api.raw('GET', 'settings').then((d) => this.data.set(d || {})); }
  async save() {
    try {
      const saved = await this.api.raw('PUT', 'settings', this.data()); this.dirty.set(false); this.toast.ok('Settings saved');
      window.dispatchEvent(new CustomEvent('bb-settings', { detail: saved })); // header logo updates at once
    } catch (e) { this.toast.err(e); }
  }
}

/* ======================================================================
   Users
   ====================================================================== */
@Component({
  selector: 'adm-users', imports: [FormsModule],
  template: `<div class="page-head"><h1>Users</h1><p class="muted">Admins can change everything; editors can manage content and enquiries but not settings or users.</p></div>
  <section class="card card--flush"><table class="table"><thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Last login</th><th></th></tr></thead><tbody>
    @for (u of rows(); track u._id) { <tr><td>{{ u.email }}</td><td>{{ u.name }}</td><td>{{ u.role }}</td><td>{{ fmt(u.lastLogin) }}</td>
      <td class="nowrap"><button class="btn btn--sm" (click)="reset(u)">Set password</button> @if (u._id !== auth.user()?.id && u._id !== auth.user()?.sub) { <button class="btn btn--sm btn--danger" (click)="del(u)">Remove</button> }</td></tr> }
  </tbody></table></section>
  <section class="card grid2"><h2 class="fld--wide">Add a user</h2>
    <div class="fld"><label class="fld__label">Email</label><input class="input" type="email" [(ngModel)]="nu.email"></div>
    <div class="fld"><label class="fld__label">Name</label><input class="input" [(ngModel)]="nu.name"></div>
    <div class="fld"><label class="fld__label">Password (8+ characters)</label><input class="input" type="password" [(ngModel)]="nu.password"></div>
    <div class="fld"><label class="fld__label">Role</label><select class="input" [(ngModel)]="nu.role"><option value="admin">Admin</option><option value="editor">Editor</option></select></div>
    <div class="fld"><button class="btn btn--primary" (click)="add()">Add user</button></div>
  </section>
  <section class="card grid2"><h2 class="fld--wide">Change my password</h2>
    <div class="fld"><label class="fld__label">Current password</label><input class="input" type="password" [(ngModel)]="pw.current"></div>
    <div class="fld"><label class="fld__label">New password</label><input class="input" type="password" [(ngModel)]="pw.next"></div>
    <div class="fld"><button class="btn" (click)="change()">Update password</button></div>
  </section>`
})
export class Users {
  readonly auth = inject(Auth);
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly rows = signal<any[]>([]);
  readonly fmt = fmt;
  nu: any = { email: '', name: '', password: '', role: 'editor' };
  pw = { current: '', next: '' };
  constructor() { this.load(); }
  async load() { try { this.rows.set(await this.api.list('users')); } catch (e) { this.toast.err(e); } }
  async add() { try { await this.api.create('users', this.nu); this.nu = { email: '', name: '', password: '', role: 'editor' }; this.toast.ok('User added'); this.load(); } catch (e) { this.toast.err(e); } }
  async reset(u: any) { const p = prompt(`New password for ${u.email} (8+ characters)`); if (!p) return; try { await this.api.update('users', u._id, { password: p }); this.toast.ok('Password updated'); } catch (e) { this.toast.err(e); } }
  async del(u: any) { if (!confirm(`Remove ${u.email}?`)) return; try { await this.api.remove('users', u._id); this.load(); } catch (e) { this.toast.err(e); } }
  async change() { try { await this.api.raw('POST', 'auth/password', this.pw); this.pw = { current: '', next: '' }; this.toast.ok('Password changed'); } catch (e) { this.toast.err(e); } }
}
