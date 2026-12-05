# Busy Bee Studio - project context

This document is a technical handoff for developing, running, testing, and deploying this project. The root [README.md](./README.md) remains the main feature guide; this file records how the application is assembled and the constraints that matter when changing or hosting it.

## What this project is

Busy Bee Studio is a content-managed photography studio website with a separate admin portal. It is not currently a static-site-only project:

- **Public site:** Angular 22 application, server-side rendered (SSR) for its public routes and SEO.
- **Admin portal:** separate Angular 22 single-page application served at `/admin/`.
- **API and web server:** Node.js + Express 5. The same process serves the public API, authenticated admin API, uploaded media, admin application, SSR pages, sitemap, and robots file.
- **Database:** MongoDB via Mongoose. Content is seeded on first startup when the database has no site settings.
- **Image processing:** Sharp auto-rotates uploads, caps the longest edge at 2400 px, converts to WebP, and creates smaller responsive variants.

There is one origin and one Node server in the intended production setup. Public pages use the same-origin `/api/public` endpoints; admin requests use `/api/admin`; media is served from `/uploads`.

## Request and content flow

1. A browser requests a public route from Express.
2. Express hands the request to Angular SSR from `client/dist/web/server/server.mjs`.
3. Angular page data is loaded from the Express public API and MongoDB.
4. An admin signs in through `/api/admin/auth/login`; authenticated editing and upload operations use the admin API.
5. Successful admin writes invalidate the public API's in-memory cache, so content changes appear on the website without rebuilding it.
6. Original uploads and generated variants live on disk under `uploads/`; media metadata and content references live in MongoDB.

### Main code locations

| Location | Responsibility |
|---|---|
| `server/index.mjs` | Express setup, API mounts, uploads/static files, SSR, database connection, initial admin, and seed startup |
| `server/config.mjs` | Environment configuration, database URL, media limits, paths, and JWT key |
| `server/models.mjs` | MongoDB/Mongoose content models |
| `server/routes/public.mjs` | Public content endpoints and enquiry submissions |
| `server/routes/admin.mjs` | Login, protected content editing, media uploads, user management |
| `server/lib/media.mjs` | Image processing, file writes, media records, and remote image import |
| `server/shared/sections.mjs` | Shared content-section definitions used to generate admin editing forms |
| `server/seed/` | Initial studio content |
| `client/projects/web/` | Public Angular SSR application |
| `client/projects/admin/` | Admin Angular application |
| `client/angular.json` | Angular build targets; admin has `/admin/` as its base href |
| `client/proxy.conf.json` | Local Angular dev-server proxy to the API and uploads |
| `uploads/` | Persistent uploaded files; must be backed up and must not be treated as disposable build output |

## Local development on Windows

### Prerequisites

- Install **Node.js 22.22.3+ or Node.js 24.15+** and a matching npm. The root package declares `node >=22.22`; the Angular CLI currently requires the higher versions listed here. The installed Node 18 runtime does not meet it.
- Install and run MongoDB locally, use a MongoDB Atlas URI, or install Docker Desktop and use the Compose setup.
- Docker is optional. It was not available in the inspected environment.
- Install dependencies from the project root (not from `client/` alone).

### Start with local MongoDB or MongoDB Atlas

In PowerShell, from the project root:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` before first startup. For local development, set `NODE_ENV=development`, use the local MongoDB URI (or your own Atlas URI), set `SITE_URL=http://localhost:4000`, and set a strong private `JWT_SECRET` and `ADMIN_PASSWORD`. Never commit `.env` or paste its values into an AI chat.

Then run:

```powershell
npm run install:all
npm run build
npm start
```

Open:

- Public site: <http://localhost:4000/>
- Admin portal: <http://localhost:4000/admin/>

On the first successful start, an empty database is seeded and the initial admin account is created. Store the generated/selected login safely and change it after signing in. The admin password is only used to create the first user; changing it later is done in the admin.

### Start using Docker Compose

1. Install and start Docker Desktop.
2. Create and configure `.env` as above.
3. From the project root:

```powershell
docker compose up -d --build
```

Open the same localhost URLs. MongoDB data is stored in the Compose volume and uploaded media is stored in the project `uploads/` folder. Stop the stack with `docker compose down`; this keeps the named database volume. Do not remove volumes unless you intend to delete local database data.

### Angular development servers

Run the API/MongoDB in one terminal:

```powershell
npm run dev:api
```

Run the public Angular dev server in another:

```powershell
npm run dev:web
```

Open <http://localhost:4200/>. The configured proxy sends `/api`, `/uploads`, and sitemap requests to port 4000.

Run the admin dev server in a third terminal:

```powershell
npm run dev:admin
```

Open <http://localhost:4300/>. It also proxies API and upload requests to port 4000. These are development-only servers; use `npm start` to test the built, same-origin production shape locally.

### Build and test

From the root:

```powershell
npm run build
```

This runs the web SSR build and admin build. Angular unit tests can be run with:

```powershell
npm --prefix client test
```

For changes to the uploader, also test the real admin/API flow: valid small image, image at the configured size ceiling, image above the ceiling, an unsupported file, a batch containing both valid and invalid files, and responsive public-page rendering with the uploaded image. Check the browser console and API response, not only the visual result.

## Image upload and layout constraints

Current configuration uses `MAX_IMAGE_MB=25` and `MAX_VIDEO_MB=300` in `.env.example`.

- The media API accepts up to 30 files per request.
- Multer currently buffers each file in memory and applies the **video** limit as its per-file transport limit.
- The image-specific limit is checked later in the upload route, after buffering. An over-limit image receives a per-file error, but may already have consumed memory.
- Images are converted to WebP, capped at 2400 px on their longest edge, and served with available 480/960/1600 px variants.
- The admin picker advertises image/video MIME types, but the server is the authority for validation.

If improving upload safety or UX, preserve both server-side enforcement and helpful client-side preflight checks. Enforce image and video limits before large in-memory buffering (for example with file-type-specific handling or streaming storage); validate content rather than trusting only the browser's MIME label; show the configured limit, selected file sizes, per-file progress, and explicit failure/success states. Keep limits configurable and ensure the UI still works on mobile and narrow screens. Do not silently drop rejected files or report a batch as fully successful when some items failed.

## Hosting and GitHub Pages

**GitHub Pages cannot host the complete application as it exists today.** It serves static files; it does not run Express/Node, Angular SSR, MongoDB, protected admin APIs, or persistent writable uploads. Publishing only the Angular browser bundle to Pages would leave the CMS/API and uploads unavailable, and public routes may not retain the current SSR/SEO/404 behavior.

### Recommended full-feature deployment

Keep the application architecture and deploy the Node app as a container or Node service on a host that supports persistent storage and outbound/inbound traffic. Use MongoDB Atlas or managed MongoDB, and persistent object/file storage for media (or a persistent disk if the chosen host supports it). The project already includes a Dockerfile and `docker-compose.yml`; the root README describes VPS/PM2 and Docker deployment.

For a real public launch:

1. Create a GitHub repository and push the source without `.env`, `.jwt-secret`, credentials, database dumps, or private media.
2. Provision a production app host and a production MongoDB database.
3. Set environment variables in the host's secret/configuration settings: `NODE_ENV=production`, `PORT` as required by the provider, `MONGODB_URI`, a strong unique `JWT_SECRET`, a strong `ADMIN_PASSWORD` for first initialization, and the canonical `SITE_URL`. Configure SMTP only if enquiry email is required.
4. Provision persistent media storage and backups. Local container filesystems are often ephemeral; verify persistence before accepting uploads.
5. Build/deploy the container or Node app, verify initial admin access, change the password, and test public pages, nested routes, admin login, API auth, image upload/size rejection, sitemap, HTTPS, and database/media backups.
6. Configure a custom domain and HTTPS. Never deploy with the sample `.env` values.

### If GitHub Pages is a strict requirement

Treat Pages as a **static public frontend only** (and export/generate static content where supported), while hosting the API, database, uploads, and admin app on a separate backend service. Configure explicit production API/media URLs, CORS, authentication, and a deployment strategy compatible with Angular's static output and route fallback. This is an architectural change, not a GitHub Pages toggle. Before implementing it, choose where the API/admin and uploaded media will live. Do not claim the full CMS is live from a Pages-only deployment.

## Safe use of Claude or another coding assistant

Give the assistant access to this project folder/repository only. Let it inspect and edit workspace files and run relevant project commands after you approve them; do not grant unrestricted access to your computer, personal files, browser profile, credentials, or administrator privileges. Keep `.env` values and account tokens out of prompts. Review every proposed change, and personally confirm any GitHub push, cloud provisioning, DNS change, paid service, or production deployment.

See [CLAUDE_PROMPT.md](./CLAUDE_PROMPT.md) for a copy-ready project brief.
