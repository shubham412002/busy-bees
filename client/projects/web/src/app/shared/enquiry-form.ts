import { Component, ChangeDetectionStrategy, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { Analytics, SERVICE_TO_TYPE, WhatsApp } from '../core/services';
import { DIRECTIVES } from '../core/directives';
import { Icon } from './ui';
import { Site } from '../core/site';

const TYPES = ['Wedding', 'Pre-Wedding', 'Maternity', 'Newborn / Kids', 'Event', 'Commercial', 'Other'];

/**
 * Enquiry form used on the home page ("short"), contact page ("full" — same fields as the
 * old site) and in the timed popup ("modal"). Saves to MongoDB via POST /api/public/enquiries.
 */
@Component({
  selector: 'bb-enquiry-form', imports: [FormsModule, NgTemplateOutlet, DIRECTIVES, Icon], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './enquiry-form.html'
})
export class EnquiryForm {
  readonly variant = input<'short' | 'full' | 'modal'>('short');
  readonly idp = input('f');
  readonly done = output<void>();
  readonly types = TYPES;
  private api = inject(Api);
  private wa = inject(WhatsApp);
  private an = inject(Analytics);
  private router = inject(Router);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly m = signal<Record<string, string>>({ name: '', lastName: '', email: '', phone: '', eventType: '', date: '', endDate: '', location: '', guests: '', story: '', company: '' });
  readonly errors = signal<Record<string, string>>({});
  readonly sending = signal(false);
  readonly sent = signal(false);
  private site = inject(Site);
  private sentName = signal('');
  /** Admin › Settings › Thank-you & auto-reply — {name} becomes the visitor's first name */
  readonly thanksTitle = computed(() => this.fill(this.site.settings().thankYouTitle || "We've got your story."));
  readonly thanksText = computed(() => this.fill(this.site.settings().thankYouText || 'Thank you. The Busy Bee team will get in touch with you shortly.'));
  private fill(t: string) { return String(t).replace(/\{name\}/g, this.sentName() || 'there'); }
  private started = false;

  readonly summary = computed(() => {
    const d = this.m(); const out: string[] = [];
    if (d['name']) out.push('Name: ' + d['name'] + (d['lastName'] ? ' ' + d['lastName'] : ''));
    if (d['eventType']) out.push('Event: ' + d['eventType']);
    if (d['date']) out.push('Date: ' + d['date'] + (d['endDate'] ? ' → ' + d['endDate'] : ''));
    if (d['location']) out.push((this.variant() === 'full' ? 'Venue: ' : 'Location: ') + d['location']);
    if (d['guests']) out.push('Guests: ' + d['guests']);
    return out.join('\n');
  });

  constructor() {
    // pre-select the event type from whatever service the visitor picked elsewhere on the site
    effect(() => {
      const svc = this.wa.service(); const type = SERVICE_TO_TYPE[svc] || (TYPES.includes(svc) ? svc : '');
      if (!type) return;
      this.m.update((d) => ({ ...d, eventType: type, story: d['story'] || (/Photo Booth|Wedding Films|Candid|Food/.test(svc) ? `Interested in: ${svc}. ` : '') }));
      this.clearErr('eventType');
    });
  }

  id(n: string) { return `${this.idp()}-${n}`; }
  set(k: string, v: string) {
    this.m.update((d) => ({ ...d, [k]: v })); this.clearErr(k);
    if (k === 'date') this.checkDate(v);
    if (k === 'eventType') { this.wa.service.set(v); this.an.track('service_select', { service: v, source: 'form_' + this.variant() }); }
  }
  focus() { if (!this.started) { this.started = true; this.startedAt = Date.now(); this.an.track('form_start', { form: this.variant() }); } }
  private startedAt = 0;
  readonly today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  /** live "is this date free?" hint under the date field (Admin › Settings › Bookings) */
  readonly avail = signal<'' | 'available' | 'limited' | 'booked'>('');
  private checkDate(v: string) {
    this.avail.set('');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < this.today) return;
    this.api.get<any>('availability?date=' + v).subscribe({ next: (r) => { if (this.m()['date'] === v) this.avail.set(r?.status || ''); }, error: () => {} });
  }
  clearErr(k: string) { if (this.errors()[k]) this.errors.update((e) => { const n = { ...e }; delete n[k]; return n; }); }

  private validate(): boolean {
    const d = this.m(), e: Record<string, string> = {}, full = this.variant() === 'full';
    if ((d['name'] || '').trim().length < 2) e['name'] = 'Please tell us your name.';
    const dg = (d['phone'] || '').replace(/\D/g, '');
    if (!dg) e['phone'] = 'Please add a phone number so we can reach you.';
    else if (dg.length < 10 || dg.length > 13) e['phone'] = 'Please enter a valid 10-digit mobile number.';
    if (full && !d['email']) e['email'] = 'Please add your email address.';
    else if (d['email'] && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d['email'])) e['email'] = "That email doesn't look quite right.";
    if (!d['eventType']) e['eventType'] = "Please choose what you'd like us to capture.";
    if (d['endDate'] && d['date'] && d['endDate'] < d['date']) e['endDate'] = "End date can't be before the start date.";
    this.errors.set(e);
    return !Object.keys(e).length;
  }

  submit(ev: Event) {
    ev.preventDefault();
    if (this.m()['company']) return;
    if (!this.validate()) {
      this.an.track('form_error', { form: this.variant() });
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.has-error input, .has-error textarea')?.focus());
      return;
    }
    this.sending.set(true);
    const { company, ...data } = this.m();
    this.api.post('enquiries', { ...data, elapsed: this.startedAt ? Date.now() - this.startedAt : 0, form: this.variant(), service: this.wa.service(), page: typeof location !== 'undefined' ? location.href : this.router.url }).subscribe({
      next: () => {
        this.sentName.set(String(data['name'] || '').trim().split(/\s+/)[0]); this.sending.set(false); this.sent.set(true);
        this.an.track('generate_lead', { event_type: data['eventType'], form: this.variant() });
        try { localStorage.setItem('bb_lead_done', '1'); } catch { /* private mode */ }
        setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('[data-success]')?.focus());
        this.done.emit();
      },
      error: (err) => {
        this.sending.set(false);
        const f = err?.error?.field;
        this.errors.set({ [f || 'eventType']: err?.error?.error || "We couldn't send that just now. Please try again, or message us on WhatsApp." });
        this.an.track('form_submit_failed', { form: this.variant() });
      }
    });
  }
  reset() { this.sent.set(false); this.m.update((d) => ({ ...d, story: '', date: '', endDate: '' })); }
  waFromForm() { return this.wa.url(this.m()['eventType'] || this.wa.service(), this.summary()); }
}
