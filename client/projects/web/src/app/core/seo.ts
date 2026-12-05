import { Injectable, inject, DOCUMENT } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Site } from './site';

export interface SeoInput {
  title?: string; description?: string; image?: string; path: string;
  type?: string; noindex?: boolean; schema?: any[];
}

const ORIGIN = 'https://busybeestudio.in';

/** Title, meta, Open Graph, canonical and JSON-LD for every route (rendered on the server). */
@Injectable({ providedIn: 'root' })
export class Seo {
  private title = inject(Title);
  private meta = inject(Meta);
  private doc = inject(DOCUMENT);
  private site = inject(Site);

  set(i: SeoInput) {
    const s = this.site.settings();
    const title = i.title || s.name || 'Busy Bee Studio';
    const desc = (i.description || '').slice(0, 300);
    const url = ORIGIN + (i.path.endsWith('/') ? i.path : i.path + '/');
    const img = this.abs(i.image || s.ogImage || '');
    this.title.setTitle(title);
    const tags: [string, string, boolean?][] = [
      ['description', desc], ['robots', i.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'],
      ['og:type', i.type || 'website', true], ['og:site_name', s.name || 'Busy Bee Studio', true], ['og:locale', 'en_IN', true],
      ['og:title', title, true], ['og:description', desc, true], ['og:url', url, true], ['og:image', img, true],
      ['twitter:card', 'summary_large_image'], ['twitter:title', title], ['twitter:description', desc], ['twitter:image', img],
      ['geo.region', 'IN-MH'], ['geo.placename', 'Ghatkopar East, Mumbai']
    ];
    if (s.geo?.lat) tags.push(['geo.position', `${s.geo.lat};${s.geo.lng}`], ['ICBM', `${s.geo.lat}, ${s.geo.lng}`]);
    for (const [k, v, prop] of tags) this.meta.updateTag(prop ? { property: k, content: v } : { name: k, content: v });

    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (!link) { link = this.doc.createElement('link'); link.rel = 'canonical'; this.doc.head.appendChild(link); }
    link.href = url;

    this.doc.head.querySelectorAll('script[data-bb-ld]').forEach((n) => n.remove());
    const ld = this.doc.createElement('script');
    ld.type = 'application/ld+json'; ld.setAttribute('data-bb-ld', '');
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': [this.business(), this.website(), ...(i.schema || [])] }).replace(/</g, '\\u003c');
    this.doc.head.appendChild(ld);
  }

  abs(u: string) { return !u ? '' : /^https?:/.test(u) ? u : ORIGIN + (u.startsWith('/') ? u : '/' + u); }

  crumbs(items: { label: string; href: string }[]) {
    return { '@type': 'BreadcrumbList', itemListElement: items.map((it, n) => ({ '@type': 'ListItem', position: n + 1, name: it.label, item: ORIGIN + it.href })) };
  }

  private business() {
    const s = this.site.settings(); const a = s.address || {};
    return {
      '@type': ['LocalBusiness', 'ProfessionalService'], '@id': ORIGIN + '/#business', name: s.name, url: ORIGIN + '/',
      logo: this.abs(s.logoUrl), image: this.abs(s.ogImage), telephone: s.phoneHref, email: String(s.emails || '').split(',')[0]?.trim(), priceRange: '₹₹',
      address: { '@type': 'PostalAddress', streetAddress: [a.line1, a.line2].filter(Boolean).join(', '), addressLocality: a.city, addressRegion: a.region, postalCode: a.postal, addressCountry: 'IN' },
      geo: s.geo?.lat ? { '@type': 'GeoCoordinates', latitude: s.geo.lat, longitude: s.geo.lng } : undefined,
      hasMap: s.mapsCid ? `https://maps.google.com/?cid=${s.mapsCid}` : undefined,
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '11:00', closes: '18:00' }],
      areaServed: [{ '@type': 'City', name: 'Mumbai' }, { '@type': 'Place', name: 'Ghatkopar' }],
      founder: String(s.founders || '').split(',').map((n: string) => n.trim()).filter(Boolean).map((name: string) => ({ '@type': 'Person', name })),
      sameAs: (s.social || []).map((x: any) => x.url).concat(s.ratings?.wedmegood?.url || []).filter(Boolean)
    };
  }
  private website() {
    return { '@type': 'WebSite', '@id': ORIGIN + '/#website', url: ORIGIN + '/', name: this.site.settings().name, inLanguage: 'en-IN', publisher: { '@id': ORIGIN + '/#business' } };
  }
}
