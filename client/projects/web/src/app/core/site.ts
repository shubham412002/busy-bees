import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api } from './api';

export interface NavItem { label: string; href?: string; children?: { label: string; href: string }[] }

/** Site-wide settings (contact, social, hours, ratings, tracking…) managed in Admin › Settings. */
@Injectable({ providedIn: 'root' })
export class Site {
  private api = inject(Api);
  readonly settings = signal<any>({});
  readonly nav = signal<NavItem[]>([]);

  readonly emails = computed<string[]>(() => String(this.settings().emails || '').split(',').map((e) => e.trim()).filter(Boolean));
  readonly social = computed<any[]>(() => this.settings().social || []);
  readonly hours = computed<any[]>(() => this.settings().hours || []);
  readonly address = computed<any>(() => this.settings().address || {});
  readonly mapEmbed = computed(() => {
    const s = this.settings(); const g = s.geo || {};
    return g.lat ? `https://maps.google.com/maps?q=${g.lat},${g.lng}+(${encodeURIComponent(s.name || 'Busy Bee Studio')})&z=17&hl=en&output=embed` : '';
  });
  readonly mapLink = computed(() => {
    const s = this.settings();
    return s.mapsCid ? `https://maps.google.com/?cid=${s.mapsCid}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(this.address().full || s.name || '')}`;
  });

  async load() {
    // never block rendering for long (also keeps build-time route extraction fast)
    const r: any = await Promise.race([firstValueFrom(this.api.get<any>('site', { settings: {}, nav: [] })), new Promise((ok) => setTimeout(() => ok(null), 4000))]);
    this.settings.set(r?.settings || {});
    this.nav.set(r?.nav || []);
  }
}
