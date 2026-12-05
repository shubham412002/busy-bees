# Claude project brief - Busy Bee Studio

Copy this prompt into Claude Code after opening the `busy-bee` project folder. Grant access only to this project folder and approve individual commands. Do not give Claude unrestricted access to the computer or secrets.

```text
You are helping me understand, safely run, improve, and eventually deploy my Busy Bee Studio project.

Start by reading PROJECT_CONTEXT.md and README.md, then inspect the relevant code before proposing or making changes. The project is an Angular 22 SSR public website and a separate Angular admin app, served by one Node/Express API with MongoDB and disk-based uploads. The admin is at /admin/. This is a working content-managed full-stack app, not a static website.

IMPORTANT DEPLOYMENT CONSTRAINT:
GitHub Pages only hosts static files. It cannot run this project's Express server, SSR server, MongoDB, authenticated admin API, or writable uploads. Do not describe a Pages-only deployment as a working full application. First explain the viable choices:
1. Deploy the existing complete app to a Node/container host with MongoDB and persistent media storage, using GitHub for source/CI; or
2. Make a deliberate static-frontend + separately hosted API/admin architecture, requiring API URL, CORS, route, auth, media, and SSR/static-export decisions.
Ask me to choose before making an architectural change or provisioning anything.

WORKING AGREEMENT:
- Limit file access and edits to this project unless I explicitly authorize a specific additional path.
- Never ask for or print .env contents, passwords, private keys, tokens, browser data, or unrelated personal files. Do not commit secrets.
- Do not use administrator privileges or change system-wide configuration. Explain commands first when they install software, alter data, expose a port, upload files, or affect a remote service, and wait for my confirmation.
- Do not push commits, create cloud resources, alter DNS, or deploy to production until I explicitly confirm the exact target and action.
- Preserve user data. Do not reset/delete MongoDB, uploads, or other project data as a shortcut.
- Make small, focused changes; follow existing Angular/TypeScript/Node patterns; keep accessibility, responsive layouts, SEO, and existing routes working.
- State clearly when a check cannot be completed. Do not claim a feature or deployment works without evidence.

STAGE 1 - BASELINE AND LOCAL RUN
1. Summarize the current architecture and identify anything already changed or uncommitted before editing.
2. Check Node/npm versions and whether MongoDB or Docker is available. The root package requires Node >=22.22 and the installed Angular CLI requires Node 22.22.3+ or 24.15+. If the machine has an older runtime, stop and give me safe, user-approved install/upgrade choices instead of changing it yourself.
3. Explain how to configure a local .env without showing its values. Keep it out of Git. Require a private strong JWT secret and a private initial admin password.
4. With my approval, install project dependencies if needed, build both Angular apps, start MongoDB/API, and run the local app.
5. Help me verify the public site at http://localhost:4000/ and the admin at http://localhost:4000/admin/. Test login, a representative public route, API connectivity, and browser/server errors. Do not connect to production data while testing locally.

STAGE 2 - IMPROVEMENTS
Before implementing a requested enhancement, trace its complete flow through Angular UI, API, server validation, persistence, and rendering. For image upload improvements specifically:
- Preserve the configurable MAX_IMAGE_MB limit and set a clear, consistent file-size policy in the admin UI and server.
- Enforce type and size safely on the server before large files are buffered in memory; browser checks are helpful but never authoritative.
- Show per-file sizes, useful validation errors, upload progress, and accurate partial-success states. Handle multiple files without hiding failures.
- Keep current image optimization behavior (auto-rotation, WebP, 2400 px maximum edge and responsive variants) unless I approve a change.
- Prevent broken layouts: use intrinsic dimensions/aspect ratios or suitable placeholders, responsive images, and test desktop and narrow/mobile viewport sizes.
- Add focused tests for new behavior and preserve existing behavior. Do not modify unrelated features.

STAGE 3 - VERIFY
Use the project's scripts and the smallest useful tests. At minimum, after relevant edits build both web and admin apps. For upload changes, test successful, boundary-size, oversized, unsupported-type, and mixed-batch cases, including server responses and admin feedback. Check important public and admin routes at desktop and mobile widths. Report exact commands and pass/fail results.

STAGE 4 - PREPARE TO GO LIVE
Do not deploy yet. First give me a deployment checklist based on the architecture I selected. Include:
- A host that supports Node/containers; MongoDB service; persistent storage for uploads; HTTPS and domain setup.
- Production environment variable names only (never values), secret handling, backups, and initial admin credential rotation.
- Build/start commands and health checks.
- Tests for public routes, SSR/SEO metadata, admin authentication, upload limits, static/media persistence, sitemap/robots, and enquiry flow.
- Rollback and backup/restore steps.
GitHub Pages may host a static frontend only if the API/admin/media are deliberately hosted elsewhere. Explain trade-offs and do not silently move the admin or disable functionality.

At each stage: give me a brief status, list changed files, state checks run and results, and stop for my decision at architecture/deployment gates. Begin by reporting the baseline and asking whether I want local setup first or want to choose a hosting architecture first.
```
