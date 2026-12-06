import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApi, Auth, Toast, fmt, thumb } from './core';
import { PickerModal } from './shared';

/* ======================================================================
   Login
   ====================================================================== */
@Component({
  selector: 'adm-login', imports: [FormsModule],
  template: `<div class="login">
    <form class="login__card" (ngSubmit)="submit()">
      <p class="brand">Busy Bee <small>Studio</small></p>
      <h1>Admin portal</h1>
      @if (expired) { <p class="alert">Your session expired — please log in again.</p> }
      @if (error()) { <p class="alert alert--err">{{ error() }}</p> }
      <label class="fld__label" for="e">Email</label><input id="e" class="input" type="email" name="email" [(ngModel)]="email" autocomplete="username" required>
      <label class="fld__label" for="p">Password</label><input id="p" class="input" type="password" name="password" [(ngModel)]="password" autocomplete="current-password" required>
      <button class="btn btn--primary btn--block" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      <a class="muted" href="/">← Back to website</a>
    </form>
  </div>`
})
export class Login {
  private auth = inject(Auth);
  private router = inject(Router);
  readonly error = signal('');
  readonly busy = signal(false);
  email = ''; password = '';
  expired = !!inject(ActivatedRoute).snapshot.queryParamMap.get('expired');
  async submit() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.login(this.email, this.password); this.router.navigate(['/']); }
    catch (e: any) { this.error.set(e?.error?.error || 'Could not sign in.'); }
    finally { this.busy.set(false); }
  }
}

/* ======================================================================
   Shell: sidebar + content
   ====================================================================== */
@Component({
  selector: 'adm-shell', imports: [RouterOutlet, RouterLink, RouterLinkActive, PickerModal],
  template: `<div class="shell" [class.nav-open]="navOpen()">
    <aside class="side">
      <a routerLink="/" class="brand">
        @if (logo(); as l) { <img class="brand__logo" [src]="t(l)" alt="" width="36" height="36"><span>{{ settings()?.name || 'Busy Bee Studio' }}</span> }
        @else { <span>Busy Bee <small>Studio · Admin</small></span> }
      </a>
      <nav>
        @for (n of nav; track n.path) {
          <a [routerLink]="n.path" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: n.path === '/' }" (click)="navOpen.set(false)"><span class="side__ic">{{ n.ic }}</span>{{ n.label }}</a>
        }
        @if (auth.isAdmin()) { <a routerLink="/users" routerLinkActive="is-active" (click)="navOpen.set(false)"><span class="side__ic">👤</span>Users</a> }
      </nav>
      <div class="side__foot">
        <a href="/" target="_blank" rel="noopener" class="btn btn--sm btn--ghost">View website ↗</a>
        <p class="muted">{{ auth.user()?.email }}</p>
        <button class="btn btn--sm" (click)="auth.logout()">Log out</button>
      </div>
    </aside>
    <div class="main">
      <header class="topbar"><button class="icon-btn topbar__menu" (click)="navOpen.set(!navOpen())" aria-label="Menu">☰</button>@if (logo(); as l) { <img class="brand__logo" [src]="t(l)" [alt]="settings()?.name || 'Busy Bee Studio'"> } @else { <span class="topbar__title">{{ settings()?.name || 'Busy Bee Studio' }}</span> }</header>
      <div class="content"><router-outlet /></div>
    </div>
    <adm-picker />
    <div class="toasts">@for (t of toast.items(); track t.id) { <div class="toast" [class.toast--err]="t.kind === 'err'">{{ t.text }}</div> }</div>
  </div>`
})
export class Shell {
  readonly auth = inject(Auth);
  readonly toast = inject(Toast);
  private api = inject(AdminApi);
  readonly navOpen = signal(false);
  readonly settings = signal<any>(null);
  readonly logo = computed(() => this.settings()?.logoUrl || '');
  readonly t = thumb;
  readonly nav = [
    { path: '/', label: 'Dashboard', ic: '◧' }, { path: '/enquiries', label: 'Enquiries', ic: '✉' },
    { path: '/pages', label: 'Pages & sections', ic: '▤' }, { path: '/galleries', label: 'Galleries', ic: '▦' },
    { path: '/films', label: 'Films', ic: '▶' }, { path: '/reviews', label: 'Reviews & videos', ic: '★' },
    { path: '/blog', label: 'Blog', ic: '✎' }, { path: '/media', label: 'Media library', ic: '⬚' }, { path: '/settings', label: 'Settings', ic: '⚙' }
  ];
  constructor() {
    this.api.raw('GET', 'settings').then((d: any) => this.settings.set(d)).catch(() => {});
    const onSaved = (e: Event) => this.settings.set((e as CustomEvent).detail);
    window.addEventListener('bb-settings', onSaved);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('bb-settings', onSaved));
  }
}

/* ======================================================================
   Dashboard
   ====================================================================== */
@Component({
  selector: 'adm-dashboard', imports: [RouterLink],
  template: `<div class="page-head"><h1>Welcome back{{ auth.user()?.name ? ', ' + auth.user().name : '' }}</h1><p class="muted">Everything on busybeestudio.in is managed from here.</p></div>
  @if (s(); as d) {
    <div class="stats">
      <a routerLink="/enquiries" class="stat stat--hot"><b>{{ d.enqNew }}</b><span>New enquiries</span></a>
      <a routerLink="/enquiries" class="stat"><b>{{ d.enq30 }}</b><span>Enquiries · 30 days</span></a>
      <a routerLink="/galleries" class="stat"><b>{{ d.images }}</b><span>Photos in {{ d.projects }} galleries</span></a>
      <a routerLink="/films" class="stat"><b>{{ d.films }}</b><span>Films</span></a>
      <a routerLink="/reviews" class="stat"><b>{{ d.reviews }}</b><span>Reviews</span></a>
      <a routerLink="/blog" class="stat"><b>{{ d.posts }}</b><span>Blog posts</span></a>
    </div>
    @if (yt(); as y) {
      <section class="card yt-sync">
        <div class="yt-sync__info"><span class="yt-sync__logo" aria-hidden="true">▶</span>
          <div><b>YouTube films</b>
            <p class="muted">{{ y.counts?.ok || 0 }} playing on the site · new channel uploads are added {{ y.autoSyncHours ? 'every ' + y.autoSyncHours + ' hours' : 'manually (auto-sync off)' }}
              @if (y.last?.ok && y.last.added) { · {{ y.last.added }} added on the last run }</p></div></div>
        @if ((y.counts?.unavailable || 0) + (y.counts?.['no-embed'] || 0); as bad) { <a routerLink="/films" class="pill pill--err">{{ bad }} hidden: can't play</a> }
        <a routerLink="/films" class="btn btn--sm">Manage films</a>
      </section>
    }
    <section class="card">
      <div class="card__head"><h2>Latest enquiries</h2><a routerLink="/enquiries" class="btn btn--sm">View all</a></div>
      <table class="table"><thead><tr><th>Received</th><th>Name</th><th>Event</th><th>Phone</th><th>Status</th></tr></thead><tbody>
        @for (e of d.recent; track e._id) { <tr><td>{{ fmt(e.createdAt) }}</td><td>{{ e.name }} {{ e.lastName }}</td><td>{{ e.eventType }}</td><td><a [href]="'tel:' + e.phone">{{ e.phone }}</a></td><td><span class="pill" [attr.data-s]="e.status">{{ e.status }}</span></td></tr> }
        @empty { <tr><td colspan="5" class="muted">No enquiries yet.</td></tr> }
      </tbody></table>
    </section>
    <section class="card quick">
      <h2>Quick actions</h2>
      <div class="row"><a routerLink="/reviews" class="btn">+ Add a video review</a><a routerLink="/galleries" class="btn">+ New gallery</a><a routerLink="/blog/new" class="btn">+ Write a blog post</a><a routerLink="/pages/home" class="btn">Edit home page</a></div>
    </section>
  }`
})
export class Dashboard {
  readonly auth = inject(Auth);
  private api = inject(AdminApi);
  readonly s = signal<any>(null);
  readonly fmt = fmt;
  readonly yt = signal<any>(null);
  constructor() {
    this.api.raw('GET', 'stats').then((d) => this.s.set(d)).catch(() => {});
    this.api.raw('GET', 'films/youtube').then((d) => this.yt.set(d)).catch(() => {});
  }
}
