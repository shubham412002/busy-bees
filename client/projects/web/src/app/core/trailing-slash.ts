import { Injectable } from '@angular/core';
import { PathLocationStrategy } from '@angular/common';

/** Keep the old site's trailing-slash URLs (/about-us/) when navigating inside the app. */
@Injectable()
export class TrailingSlashLocationStrategy extends PathLocationStrategy {
  override prepareExternalUrl(internal: string): string {
    const url = super.prepareExternalUrl(internal);
    const m = url.match(/^([^?#]*)(.*)$/);
    if (!m) return url;
    const [, path, rest] = m;
    if (path === '' || path.endsWith('/') || /\.[a-z0-9]{2,5}$/i.test(path)) return url;
    return `${path}/${rest}`;
  }
}
