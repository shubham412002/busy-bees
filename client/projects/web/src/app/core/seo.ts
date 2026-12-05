import { Injectable, inject, DOCUMENT } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Site } from './site';

export interface SeoInput {
  title?: string; description?: string; image?: string; path: string;
  type?: string; noindex?: boolean; schema?: any[]; imageAlt?: string;
}

/** Google shows ~60 title chars and ~160 description chars — trim on a word boundary instead of mid-word */
const clip = (v: string, n: number) => { v = String(v || '').replace(/\s+/g, ' ').trim(); if (v.length <= n) return v; const c = v.slice(0, n - 1); return c.slice(0, Math.max(c.lastIndexOf(' '), n - 20)).replace(/[\s,.;:–—-]+$/, '') + '…'; };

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
    const name = s.name || 'Busy Bee Studio';
    const title = clip(i.title || name, 70);
    // never ship an empty description: fall back to the site tagline so every page has a unique-ish snippet
    const desc = clip(i.description || `${title.replace(/\s*[|—-]\s*Busy Bee Studio.*$/i, '')} — ${s.tagline || 'Candid wedding photography, pre-wedding shoots and wedding films by Busy Bee Studio, Ghatkopar East, Mumbai.'}`, 160);
    const url = ORIGIN + (i.path.endsWith('/') ? i.path : i.path + '/');
    const img = this.abs(i.image || s.ogImage || '');
    this.title.setTitle(title);
    const tags: [string, string, boolean?][] = [
      ['description', desc], ['robots', i.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'],
      ['og:type', i.type || 'website', true], ['og:site_name', s.name || 'Busy Bee Studio', true], ['og:locale', 'en_IN', true],
      ['og:title', title, true], ['og:description', desc, true], ['og:url', url, true], ['og:image', img, true],
      ['og:image:alt', i.imageAlt || title, true], ['og:image:secure_url', img, true],
      ['twitter:card', 'summary_large_image'], ['twitter:title', title], ['twitter:description', desc], ['twitter:image', img], ['twitter:image:alt', i.imageAlt || title],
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

  /** schema.org VideoObject for a film — makes the films eligible for Google video results */
  video(f: any) {
    return { '@type': 'VideoObject', name: `${f.title}${f.type ? ' — ' + f.type : ''}`, description: `${f.type || 'Wedding film'} of ${f.title}, filmed by Busy Bee Studio, Mumbai.`,
      thumbnailUrl: [`https://i.ytimg.com/vi/${f.youtubeId}/hqdefault.jpg`, `https://i.ytimg.com/vi/${f.youtubeId}/maxresdefault.jpg`],
      uploadDate: f.publishedAt || f.createdAt, embedUrl: `https://www.youtube.com/embed/${f.youtubeId}`, url: `https://www.youtube.com/watch?v=${f.youtubeId}`,
      publisher: { '@id': ORIGIN + '/#business' } };
  }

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
