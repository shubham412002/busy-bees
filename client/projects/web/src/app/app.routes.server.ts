import { RenderMode, ServerRoute } from '@angular/ssr';

// Every page is rendered on request so content edited in the admin portal shows up immediately.
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Server }];
