import { Component, Injectable, computed, effect, inject, input, model, output, signal, forwardRef, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApi, Toast, getPath, move, setPath, thumb } from './core';

/* ======================================================================
   Media picker (modal) — choose from library, upload, or paste a URL
   ====================================================================== */
@Injectable({ providedIn: 'root' })
export class Picker {
  readonly state = signal<{ type: 'image' | 'video'; multiple: boolean; resolve: (v: string[] | null) => void } | null>(null);
  pick(type: 'image' | 'video' = 'image', multiple = false): Promise<string[] | null> {
    return new Promise((resolve) => this.state.set({ type, multiple, resolve }));
  }
  done(v: string[] | null) { this.state()?.resolve(v); this.state.set(null); }
}

@Component({
  selector: 'adm-picker', imports: [FormsModule],
  template: `@if (p.state(); as st) {
  <div class="modal" (click)="$event.target === $event.currentTarget && p.done(null)">
    <div class="modal__panel modal__panel--wide">
      <header class="modal__head"><h3>{{ st.multiple ? 'Choose ' + st.type + 's' : 'Choose an ' + st.type }}</h3><button class="icon-btn" (click)="p.done(null)" aria-label="Close">✕</button></header>
      <div class="picker__bar">
        <input class="input" placeholder="Search library…" [(ngModel)]="q" (ngModelChange)="load()">
        <label class="btn btn--primary">Upload<input type="file" hidden [attr.accept]="st.type === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/*'" multiple (change)="upload($any($event.target).files)"></label>
      </div>
      @if (progress() > 0 && progress() < 100) { <div class="progress"><span [style.width.%]="progress()"></span></div> }
      <div class="picker__grid">
        @for (m of items(); track m._id) {
          <button type="button" class="picker__item" [class.is-sel]="sel().includes(m.url)" (click)="toggle(m.url)">
            @if (m.type === 'image') { <img [src]="t(m.url)" (error)="$any($event.target).src = m.url" [alt]="m.alt || ''" loading="lazy"> } @else { <video [src]="m.url" muted preload="metadata"></video> }
            <span>{{ m.filename }}</span>
          </button>
        } @empty { <p class="muted">No files yet — upload some, or paste a URL below.</p> }
      </div>
      <footer class="modal__foot">
        <input class="input" placeholder="…or paste an image / video URL" [(ngModel)]="url">
        <button class="btn" (click)="p.done(null)">Cancel</button>
        <button class="btn btn--primary" [disabled]="!sel().length && !url" (click)="confirm()">Use {{ sel().length > 1 ? sel().length + ' files' : 'selected' }}</button>
      </footer>
    </div>
  </div>
  }`
})
export class PickerModal {
  readonly p = inject(Picker);
  private api = inject(AdminApi);
  private toast = inject(Toast);
  readonly items = signal<any[]>([]);
  readonly sel = signal<string[]>([]);
  readonly progress = signal(0);
  q = ''; url = '';
  readonly t = thumb;
  constructor() {
    // (re)load whenever the picker opens
    effect(() => { if (this.p.state()) untracked(() => { this.sel.set([]); this.url = ''; this.progress.set(0); this.load(); }); });
  }
  async load() { try { this.items.set(await this.api.list('media', { type: this.p.state()?.type || 'image', q: this.q })); } catch (e) { this.toast.err(e); } }
  toggle(u: string) { const st = this.p.state()!; this.sel.set(st.multiple ? (this.sel().includes(u) ? this.sel().filter((x) => x !== u) : [...this.sel(), u]) : [u]); }
  async upload(fl: FileList) {
    const files = Array.from(fl || []); if (!files.length) return;
    try {
      const r = await this.api.upload(files, (x) => this.progress.set(x));
      this.progress.set(100);
      r.errors?.forEach((e: any) => this.toast.show(`${e.file}: ${e.error}`, 'err'));
      await this.load();
      const urls = r.items.map((m: any) => m.url);
      this.sel.set(this.p.state()?.multiple ? [...this.sel(), ...urls] : urls.slice(0, 1));
      this.toast.ok(`Uploaded ${r.items.length} file${r.items.length === 1 ? '' : 's'}`);
    } catch (e) { this.toast.err(e); }
  }
  confirm() { const v = [...this.sel()]; if (this.url.trim()) v.push(this.url.trim()); this.p.done(v); }
}

/* ======================================================================
   Image / video field
   ====================================================================== */
@Component({
  selector: 'adm-media-field', imports: [FormsModule],
  template: `<div class="mfield">
    <div class="mfield__preview">
      @if (value()) {
        @if (type() === 'video') { <video [src]="value()" muted preload="metadata"></video> } @else { <img [src]="t(value())" (error)="$any($event.target).src = value()" alt=""> }
      } @else { <span class="muted">No {{ type() }}</span> }
    </div>
    <div class="mfield__side">
      <input class="input input--sm" [ngModel]="value()" (ngModelChange)="value.set($event)" placeholder="URL">
      <div class="row"><button type="button" class="btn btn--sm" (click)="choose()">Choose…</button>@if (value()) { <button type="button" class="btn btn--sm btn--ghost" (click)="value.set('')">Remove</button> }</div>
    </div>
  </div>`
})
export class MediaField {
  readonly value = model<string>('');
  readonly type = input<'image' | 'video'>('image');
  private picker = inject(Picker);
  readonly t = thumb;
  async choose() { const r = await this.picker.pick(this.type(), false); if (r?.length) this.value.set(r[0]); }
}

/* ======================================================================
   Image list manager (project galleries, post galleries)
   ====================================================================== */
@Component({
  selector: 'adm-images', imports: [FormsModule],
  template: `<div class="imgs">
    <div class="imgs__bar">
      <strong>{{ images().length }} photos</strong>
      <button type="button" class="btn btn--primary btn--sm" (click)="add()">+ Add photos</button>
      @if (images().length) { <span class="muted">Drag to reorder · the first photo is used as the cover if none is set</span> }
    </div>
    <div class="imgs__grid">
      @for (im of images(); track im.url + $index; let i = $index) {
        <div class="imgs__item" draggable="true" (dragstart)="drag = i" (dragover)="$event.preventDefault()" (drop)="drop(i)">
          <img [src]="t(im.url)" (error)="$any($event.target).src = im.url" [alt]="im.alt || ''" loading="lazy">
          <input class="input input--sm" [ngModel]="im.alt" (ngModelChange)="setAlt(i, $event)" placeholder="Alt text (for SEO)">
          <div class="imgs__actions">
            <button type="button" class="icon-btn" (click)="shift(i, -1)" title="Move left">←</button>
            <button type="button" class="icon-btn" (click)="shift(i, 1)" title="Move right">→</button>
            @if (setCover) { <button type="button" class="icon-btn" (click)="cover.emit(im.url)" title="Use as cover">★</button> }
            <button type="button" class="icon-btn icon-btn--danger" (click)="del(i)" title="Remove">✕</button>
          </div>
        </div>
      }
    </div>
  </div>`
})
export class ImagesManager {
  readonly images = model<{ url: string; alt: string }[]>([]);
  readonly cover = output<string>();
  setCover = true;
  drag = -1;
  private picker = inject(Picker);
  readonly t = thumb;
  async add() { const r = await this.picker.pick('image', true); if (r?.length) this.images.set([...this.images(), ...r.map((url) => ({ url, alt: '' }))]); }
  shift(i: number, d: number) { this.images.set(move(this.images(), i, d)); }
  del(i: number) { this.images.set(this.images().filter((_, k) => k !== i)); }
  setAlt(i: number, v: string) { const a = [...this.images()]; a[i] = { ...a[i], alt: v }; this.images.set(a); }
  drop(i: number) { if (this.drag < 0 || this.drag === i) return; const a = [...this.images()]; const [x] = a.splice(this.drag, 1); a.splice(i, 0, x); this.images.set(a); this.drag = -1; }
}

/* ======================================================================
   Schema-driven field editor (Pages & Sections, Settings)
   ====================================================================== */
@Component({
  selector: 'adm-fields', imports: [FormsModule, MediaField, forwardRef(() => Fields)],
  template: `<div class="fields">
    @for (f of defs(); track f.key) {
      <div class="fld" [class.fld--wide]="wide(f)">
        <label class="fld__label">{{ f.label }}</label>
        @switch (f.type) {
          @case ('textarea') { <textarea class="input" rows="4" [ngModel]="val(f.key)" (ngModelChange)="set(f.key, $event)"></textarea> }
          @case ('rich') { <textarea class="input input--rich" rows="3" [ngModel]="val(f.key)" (ngModelChange)="set(f.key, $event)"></textarea><small class="muted">Tip: *word* = italic · new line = new line</small> }
          @case ('image') { <adm-media-field [value]="val(f.key) || ''" (valueChange)="set(f.key, $event)" /> }
          @case ('video') { <adm-media-field type="video" [value]="val(f.key) || ''" (valueChange)="set(f.key, $event)" /> }
          @case ('number') { <input class="input" type="number" [ngModel]="val(f.key)" (ngModelChange)="set(f.key, $event === null || $event === '' ? null : +$event)"> }
          @case ('boolean') { <label class="switch"><input type="checkbox" [ngModel]="!!val(f.key)" (ngModelChange)="set(f.key, $event)"><span></span></label> }
          @case ('select') { <select class="input" [ngModel]="val(f.key) ?? ''" (ngModelChange)="set(f.key, $event)">@for (o of f.options; track o) { <option [value]="o">{{ o || '—' }}</option> }</select> }
          @case ('multiselect') { <div class="chips">@for (o of f.options; track o) { <label class="chip"><input type="checkbox" [checked]="(val(f.key) || []).includes(o)" (change)="toggleMulti(f.key, o)"><span>{{ o }}</span></label> }</div> }
          @case ('list') {
            <div class="list">
              @for (row of val(f.key) || []; track $index; let i = $index) {
                <details class="list__row" [open]="openRow() === f.key + i">
                  <summary (click)="$event.preventDefault(); openRow.set(openRow() === f.key + i ? '' : f.key + i)">
                    <span class="list__n">{{ i + 1 }}</span><span class="list__title">{{ rowTitle(row) }}</span>
                    <span class="list__actions">
                      <button type="button" class="icon-btn" (click)="$event.stopPropagation(); moveRow(f.key, i, -1)" title="Move up">↑</button>
                      <button type="button" class="icon-btn" (click)="$event.stopPropagation(); moveRow(f.key, i, 1)" title="Move down">↓</button>
                      <button type="button" class="icon-btn icon-btn--danger" (click)="$event.stopPropagation(); delRow(f.key, i)" title="Delete">✕</button>
                    </span>
                  </summary>
                  <adm-fields [defs]="f.item" [data]="row" (changed)="rowChanged(f.key, i, $event)" />
                </details>
              }
              <button type="button" class="btn btn--sm" (click)="addRow(f)">+ Add {{ (f.label || 'item').replace(/s$/, '').toLowerCase() }}</button>
            </div>
          }
          @default { <input class="input" [type]="f.type === 'url' ? 'url' : 'text'" [placeholder]="f.type === 'link' ? '/photography/wedding/' : ''" [ngModel]="val(f.key)" (ngModelChange)="set(f.key, $event)"> }
        }
      </div>
    }
  </div>`
})
export class Fields {
  readonly defs = input<any[]>([]);
  readonly data = input<any>({});
  readonly changed = output<any>();
  readonly openRow = signal('');
  wide(f: any) { return ['textarea', 'rich', 'list', 'image', 'video', 'multiselect'].includes(f.type); }
  val(k: string) { return getPath(this.data() || {}, k); }
  private emit(next: any) { this.changed.emit(next); }
  set(k: string, v: any) { const d = structuredClone(this.data() || {}); setPath(d, k, v); this.emit(d); }
  toggleMulti(k: string, o: string) { const cur: string[] = this.val(k) || []; this.set(k, cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]); }
  addRow(f: any) { const cur = [...(this.val(f.key) || [])]; cur.push(Object.fromEntries(f.item.map((x: any) => [x.key, x.type === 'boolean' ? false : x.type === 'multiselect' ? [] : '']))); this.set(f.key, cur); this.openRow.set(f.key + (cur.length - 1)); }
  delRow(k: string, i: number) { if (!confirm('Delete this item?')) return; this.set(k, (this.val(k) || []).filter((_: any, n: number) => n !== i)); }
  moveRow(k: string, i: number, d: number) { this.set(k, move(this.val(k) || [], i, d)); }
  rowChanged(k: string, i: number, row: any) { const cur = [...(this.val(k) || [])]; cur[i] = row; this.set(k, cur); }
  rowTitle(r: any) { return r?.title || r?.name || r?.q || r?.caption || r?.label || r?.days || r?.value || r?.alt || (r?.image ? r.image.split('/').pop() : '') || 'Item'; }
}
void computed;
