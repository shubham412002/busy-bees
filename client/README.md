# Busy Bee Studio — Angular workspace

Two Angular apps (see the main README one folder up):

- `projects/web`   – public website, server-side rendered (Angular SSR)
- `projects/admin` – admin portal (served at `/admin/`)

```bash
npm install
npm run build:all          # → dist/web (SSR) and dist/admin
npm run start:web          # dev server on :4200 (proxies /api to the Node server on :4000)
npm run start:admin        # dev server on :4300
```
