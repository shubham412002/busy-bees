import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Pwa } from './core';

@Component({ selector: 'app-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  // start early so the browser's "install app" offer is caught on any screen
  private pwa = inject(Pwa);
}
