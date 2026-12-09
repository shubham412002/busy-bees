# Busy Bee Studio — Handbook

Everything about this website in one place: what it is, how it works, how to use the admin panel, which admin field shows up where on the site, and how to put it online.

- **Part 1** — the idea and how the pieces fit together
- **Part 2** — using the admin panel (adding photos, films, blogs, reviews, handling leads)
- **Part 3** — which admin data feeds which part of the website
- **Part 4** — deploying it online (website + admin + backend + database)
- **Part 5** — commands, maintenance and troubleshooting

---

## Part 1 — The project

### The idea

Busy Bee Studio is a Mumbai wedding photography and film studio. The website has two jobs:

1. **Show the work beautifully** — photo galleries, wedding films, stories, reviews — fast, on any phone.
2. **Turn visitors into enquiries** — every page leads to the enquiry form, WhatsApp or a call, and every enquiry lands in the admin panel (with email / phone notifications).

Everything you see on the website is editable from the **admin panel** without touching code: texts, photos, films, blog posts, reviews, contact details, logos. Changes appear on the live site within seconds.

### The three parts — and why they are one app

| Part | What it is | Address |
|---|---|---|
| **Website** | The public site visitors see (Angular, server-rendered so Google can read every page) | `https://your-domain/` |
| **Admin panel** | The private editor for the studio team (installable on a phone as an app) | `https://your-domain/admin/` |
| **Backend (API)** | The Node.js / Express server that stores and serves all data, handles uploads, sends emails | `https://your-domain/api/…` |
| **Database** | MongoDB — all texts, galleries, films, posts, reviews, enquiries, users, settings | separate service (see Part 4) |
| **Uploaded files** | Photos and videos uploaded in the admin (`uploads/` folder) | `https://your-domain/uploads/…` |

The website, admin panel and backend are **one Node.js process** (`npm start`). You deploy **one app** plus **one database**. There is nothing separate to deploy for the admin or the website.

```
 Visitor's browser ──►  ┌──────────────── Node.js app (npm start) ────────────────┐
                        │  /            website pages (rendered on the server)    │
 Studio team ──────────►│  /admin/      admin panel                               │ ◄──► MongoDB
                        │  /api/public  data for the website, enquiry form        │      (Atlas)
                        │  /api/admin   login-protected editing + uploads         │
                        │  /uploads     photos & videos  ◄── uploads/ folder (disk)│
                        └──────────────────────────────────────────────────────────┘
```

### What happens on each user action (how the database is used)

| Action | What happens |
|---|---|
| **A visitor opens a page** | The server reads the content from MongoDB (cached in memory for ~30 s), renders the page and sends it. Photos come from `/uploads`, films from YouTube. |
| **A visitor sends the enquiry form** | `POST /api/public/enquiries` → checked (name, phone, dates, spam/links, max 8 per 10 min per visitor) → **saved in MongoDB `enquiries`** → studio alerted (email / WhatsApp / webhook / admin-app notification) → the visitor gets the thank-you email (if SMTP is set) → appears in **Admin › Enquiries** immediately. |
| **The admin edits a text, gallery, film, post…** | `PUT/POST /api/admin/…` (login required) → saved in MongoDB → the public cache is cleared → the live site shows the change on the next page load. No rebuild, no restart. |
| **The admin uploads a photo** | Converted to **WebP** (max 2560 px, quality 85), plus 480/960/1600/2400 px copies for phones → files saved in `uploads/YYYY/MM/` → a record saved in MongoDB `media`. |
| **YouTube sync** (every 6 h, or "Sync from YouTube now") | New channel uploads are added to Films automatically; every film is re-checked and ones YouTube says can't play (private / deleted / embedding off) are hidden, with the reason shown in Admin › Films. |
| **MongoDB is temporarily down** | The site stays up; data requests answer "temporarily unavailable"; the server reconnects by itself. |

### Where things live in the code

| Folder | What |
|---|---|
| `server/` | Backend: `index.mjs` (server), `routes/public.mjs` (website API + enquiries), `routes/admin.mjs` (admin API), `models.mjs` (database collections), `lib/` (images, email, YouTube, notifications), `shared/sections.mjs` (**the list of every editable field** — the admin forms are generated from it), `seed/` (starter content), `scripts/` (maintenance) |
| `client/projects/web/` | Website (Angular) |
| `client/projects/admin/` | Admin panel (Angular) |
| `uploads/` | Uploaded photos/videos — **this is data, back it up, never delete** |

---

## Part 2 — Using the admin panel

Open `https://your-domain/admin/` and sign in. The first admin account is created on the very first start from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` — change the password afterwards in **Users**.

> On a phone, open the admin in Chrome/Safari and choose **Add to Home screen** — it installs like an app and can notify you of new leads (needs the live `https://` address).

### Dashboard
Counts (new enquiries, photos, films, reviews) and the latest enquiries. Click any number to go there.

### Enquiries (your leads)
Every form submission from the website. Click a row to see all details, change its **status** (New → Contacted → Quoted → Booked → Closed, or Spam), add private notes, call / WhatsApp / email the person. After the event, **★ Ask for a review** opens WhatsApp with your review request (Settings › Bookings) and your Google review link (Settings › Ratings) already filled in. **Export CSV** downloads them all. Link-stuffed spam is saved with status *Spam* and does not send alerts.

### Pages & sections — all the texts and section images
Pick a page (Home, About, Wedding, Films pages, Blog, Contact…), then a section, edit, **Save**. Tips:
- In titles, `*word*` makes a word *italic*; a new line in the box = a new line on the site.
- Image fields: **Upload from computer**, **Library / link…** (choose an existing photo or paste an image link — it is checked and copied into your library), or **Remove**.
- List sections (stories, services, FAQ, steps…): add, remove, drag to reorder items.
- **SEO** (per page): the Google title, description and share image.
- If you leave a field empty, the website shows a sensible built-in default instead of a blank space.

### Galleries — photos
Galleries are grouped by category (Wedding, Pre-wedding, Commercial, Kids/Maternity).
- **Add photos**: open a gallery → **Add photos** → upload (several at once) or pick from the library → **Save**. They appear on the website immediately.
- Drag photos to reorder; the first photo is the cover unless you choose one. Write *alt text* (what's in the photo) — it helps Google Images.
- Wedding and Kids show all galleries as one big photo grid; Pre-wedding and Commercial show a card per story with its own page.
- Visitors click any photo to open the full-screen viewer (arrows, swipe, thumbnails).

### Films — videos
- **Add a film**: paste the YouTube link, a title (e.g. "Riya & Purav"), a type (Highlight, Teaser…), pick the page tab → **+ Add film**. The video is checked first: if YouTube won't allow it to play on other websites you get the reason straight away.
- **Top** = pin to the top of its page · **Home** = show on the home page · **Visible** = show/hide.
- **Sync from YouTube now** imports new channel uploads (also runs automatically every 6 h). **Check all videos** re-checks every film.
- Hidden videos (red "hidden" pill) show *why* (private, deleted, embedding off). Fix it in YouTube Studio → video → *Show more* → tick **Allow embedding** / make **Public** → **Check all videos**.

### Reviews & videos
Written reviews (name, source, rating, quote) and video reviews (YouTube link or uploaded MP4 + poster image). **Show on home page** controls the home slider.

### Blog
**+ New post**: title, category, date, short excerpt, body, cover photo, optional gallery or a link to an existing gallery → **Published** → Save. In the body: a blank line starts a new paragraph, `## ` starts a heading, `**bold**`, `*italic*`, `> ` a quote. The address is created from the title (editable).

### Media library
Every uploaded photo and video. Upload many at once, edit alt text, delete unused files. Photos are converted to WebP automatically — upload the original, there's no need to resize first (max size: `MAX_IMAGE_MB`, default 25 MB).

### Settings
Business name and **logos** (header/footer logo, a version for dark backgrounds, mouse-cursor logo), phone, emails, WhatsApp, address & map, opening hours, ratings (Google / WedMeGood), social profiles, thank-you message and automatic reply to enquiries, lead alerts (who gets emailed / WhatsApped), booking limits (blocked dates, max events per day — shown as an availability hint on the form), analytics IDs (GA4, GTM, Meta Pixel), and the delay before the enquiry popup appears.

### Users
Add team members: **Admin** (everything, including Settings and Users) or **Editor** (content only). Removing a user signs them out within a minute.

---

## Part 3 — Which admin data feeds which part of the website

Built-in texts are only a fallback: whatever is filled in the admin always wins. (Verified automatically: every field below was given a unique test value in a copy of the database and found on the rendered site.)

### Home page (`/`) — Admin › Pages & sections › Home

| Section (admin) | Fields | Where it appears |
|---|---|---|
| Hero | eyebrow, title, sub, primary/secondary button, image, mobile image, video | Full-screen top banner (mobile image on phones, background video on desktop) |
| Opening statement | title, note, image | "We don't just photograph the moment…" block |
| Signature stories | eyebrow, title, items (title, category label, filter categories, tag line, image, overlapping image, link), empty-state title/text | "Stories worth remembering" with filter pills |
| Journeys | eyebrow, title, cards, CTA title | Category cards row |
| Philosophy | eyebrow, title, lead, text, principles (image, title, text) | "Why Busy Bee" principles |
| Services | eyebrow, title, intro, items (name, description, image, link), note | "An index of stories" — list on the right, pinned photo on the left |
| Films | eyebrow, title | Heading of the home film strip (films themselves: Admin › Films, **Home** ticked) |
| Reviews | eyebrow, title, note | Heading of the review slider (reviews: Admin › Reviews, **Show on home page**) |
| Experience | eyebrow, title, steps (title, text, image) | "From hello to forever" steps with pinned photo |
| About | eyebrow, title, lead, text, image | "Behind the lens" |
| Behind the scenes | eyebrow, title, sub, items (image, caption, alt) | Masonry photo wall (opens the viewer) |
| Photo booth | eyebrow, title, text, marquee words, images | "The party within the party" |
| Testimonials | eyebrow, images | Quote slider background photos (quotes come from Reviews) |
| Proof | items | Numbers / proof strip |
| Instagram | eyebrow, title, tiles (image, label) | Instagram tiles (link = Settings › Social, first profile) |
| Journal | eyebrow, title | Heading of latest blog posts (posts: Admin › Blog) |
| Location | eyebrow, title, text | Map + address block (address/phone/hours: Settings) |
| FAQ | eyebrow, title, items (question, answer) | "Questions, answered" (also sent to Google as FAQ rich results) |
| Enquire | eyebrow, title, sub, image | Bottom enquiry form block |

### Other pages — Admin › Pages & sections › (page)

| Page | Sections | Notes |
|---|---|---|
| About (`/about-us/`) | hero, story, feature, cards, cta | |
| Wedding / Pre-wedding / Commercial / Kids (`/photography/…/`) | hero, intro, cta | Photos come from **Galleries** of that category |
| Highlights / Wedding teasers / Pre-wedding films / Miscellaneous (`/…/`) | hero, cta | Films come from **Films** (that tab) |
| Blog (`/blog/`) | hero, cta | Posts come from **Blog** |
| Contact (`/contact-us/`) | hero, form | Contact details come from **Settings** |

Every page's **hero** has: eyebrow, title, sub, image, mobile image (phones), background video (desktop). Every **cta** band has: text, sub, button label, service (pre-selects the service in WhatsApp/enquiry).

### Collections (lists of things)

| Admin section | Appears on |
|---|---|
| Galleries | Photography pages, story pages (`/photography/pre-wedding/<story>/`), blog posts linked to a gallery, sitemap |
| Films | The four film pages (pinned first), home film strip (**Home** ticked, topped up with the newest uploads), Google video sitemap |
| Reviews | Home review slider and quotes, enquiry popup quote |
| Blog | `/blog/`, each post at `/<post-address>/`, home "Journal", sitemap |
| Media library | Source for every image field |

### Settings

| Setting | Used for |
|---|---|
| Business name, founders | Header/footer, page titles, Google business info |
| Website logo / dark version / white option | Header and footer logo (dark version preferred — the header is dark) |
| Mouse cursor logo | Desktop custom cursor (empty = website logo) |
| Default share image | Social share previews, enquiry popup photo |
| Phone, emails | Header menu, footer, contact page, call buttons, Google business info |
| WhatsApp number + message | Every WhatsApp button (message pre-filled with the chosen service) |
| Address, map, hours | Footer, contact page, home location block, Google business info |
| Ratings (Google, WedMeGood) | Review section, enquiry popup |
| Social profiles | Footer icons, mobile menu, Instagram section |
| Thank-you title/text | Shown after sending the enquiry form |
| Auto-reply email (subject, body), WhatsApp auto-reply | Sent to the person who enquired (server-side, needs SMTP / WhatsApp keys) |
| Lead alerts, notify email, webhook | Who is told about new enquiries (server-side) |
| Blocked dates, max events per day | Availability hint on the enquiry form date field |
| Review request message | The **★ Ask for a review** WhatsApp button in Admin › Enquiries (`{name}`, `{link}` = Google review link) |
| GA4 / GTM / Meta Pixel IDs | Analytics scripts loaded on the website |
| Popup delay | Seconds before the enquiry popup opens (0 = never automatically) |

---

## Part 4 — Deploying it online

### Can it go on GitHub Pages or Vercel?

- **GitHub** — yes, as the place your **code** lives (and from which your host deploys automatically). **GitHub Pages cannot run it**: Pages only serves static files; this site needs a running Node.js server, a database and a folder for uploads.
- **Vercel** — **not recommended as-is.** Vercel runs code as short-lived serverless functions with no permanent disk: photos uploaded in the admin would disappear, and the Express server, YouTube auto-sync and image processing don't fit that model. Moving to Vercel would require storing uploads in a cloud bucket (S3 / Cloudinary / Vercel Blob) first — a code change, not a setting.
- **Recommended** — one small Node.js host with a **persistent disk** + **MongoDB Atlas** (free) for the database.

### Your local MongoDB — what happens to it

A server on the internet **cannot reach the MongoDB on your computer**. For the live site you use a **cloud database (MongoDB Atlas, free tier)** and copy your local data into it once. After that, the live site and admin read/write Atlas — every enquiry, edit and upload record goes there. Your local MongoDB stays as your own test copy.

### Step 1 — Put the code on GitHub

```powershell
git remote add origin https://github.com/<you>/busy-bee.git
git push -u origin main
```
`.env`, `.jwt-secret`, `node_modules/` and `client/dist/` are already ignored — never commit them.
The `uploads/` folder (all site photos, already WebP-compressed) **is** in Git, so any host that deploys from GitHub has every photo. After uploading new photos in your *local* admin, commit and push them too.

### Step 2 — Create the database (MongoDB Atlas, free)

1. Sign up at mongodb.com/atlas → **Create** a free **M0** cluster (region: Mumbai `ap-south-1`).
2. **Database Access** → add a user with a strong password.
3. **Network Access** → allow your host's IP (or `0.0.0.0/0` if your host has no fixed IP).
4. **Connect → Drivers** → copy the connection string, e.g.
   `mongodb+srv://studio:<password>@cluster0.xxxxx.mongodb.net/busybee?retryWrites=true&w=majority`

### Step 3 — Copy your local data into Atlas (once)

From the project folder (uses the `MONGODB_URI` in your `.env` as the source — nothing extra to install):

```powershell
npm run db:copy -- "mongodb+srv://studio:<password>@cluster0.xxxxx.mongodb.net/busybee"
```
It copies everything (pages, galleries, films, blog, reviews, enquiries, settings, admin user). It refuses to overwrite a database that already has data; add `--replace` to overwrite on purpose (e.g. to refresh the demo).

Alternative with *MongoDB Database Tools*:

```powershell
mongodump --uri "mongodb://127.0.0.1:27017/busybee" --out .\db-backup
mongorestore --uri "mongodb+srv://studio:<password>@cluster0.xxxxx.mongodb.net" --nsInclude "busybee.*" .\db-backup
```
(Or skip this: an empty database is filled with the starter content automatically on first start.)

### Step 4 — Deploy the app (pick one)

**Free demo — Render.com free plan (for showing the client)**

Everything (website, `/admin`, API) runs as one free Render web service built from GitHub; the database is Atlas (Steps 2–3). The repo contains `render.yaml`, so Render fills in the build/start commands and most settings.

1. Push the code to GitHub (Step 1) and copy your data to Atlas (Steps 2–3). In Atlas › Network Access allow `0.0.0.0/0` (Render has no fixed IP).
2. render.com → sign in with GitHub → **New › Blueprint** → choose the `busy-bees` repo → **Apply**.
3. Render asks for the secret values:
   - `MONGODB_URI` — the Atlas string ending in `/busybee`
   - `SITE_URL` — `https://busy-bee-studio.onrender.com` (the address Render shows; fix it later if it differs)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — only used if the database has no users (after `db:copy` your local admin login works)
   - `SMTP_*` — the same values as your `.env` (leave empty to skip email)
4. Wait for the first build (~5–8 min). Open the address → website; `/admin/` → admin.
5. Every `git push` to `main` redeploys automatically.

Limits of the free plan — fine for a demo, not for the real launch:
- It **sleeps after 15 minutes** without visitors; the next visit takes ~1 minute to wake. Open it a minute before showing the client.
- **No permanent disk**: photos uploaded in the *live* admin disappear on the next deploy/restart (their library entries stay, the files return 404). For the demo, upload photos in your local admin, then `git push` and `npm run db:copy -- "<atlas uri>" --replace`. Text edits, films, reviews, blogs and enquiries are in Atlas and are kept.
- `NOINDEX=true` keeps the demo off Google, so it never competes with the real domain. Remove it on the real launch.


**Option A — Render.com (simplest, ~US$7/month + disk)**
1. New → **Web Service** → connect the GitHub repo.
2. Build command: `npm run install:all && npm run build` · Start command: `npm start`
3. **Disks** → add a disk mounted at `/var/data/uploads` (5 GB is plenty to start).
4. Environment variables (below), with `UPLOADS_DIR=/var/data/uploads`.
5. Copy your local `uploads/` folder onto the disk once (Render shell / `scp`), so existing photos keep working.

**Option B — Railway.app** — same idea: deploy from GitHub, add a **Volume** mounted for uploads, set the variables. (Railway also offers MongoDB, but Atlas is recommended for backups.)

**Option C — Your own VPS** (DigitalOcean / Lightsail / Hostinger, ~US$5–6/month, most control)
```bash
# Ubuntu, once
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash - && sudo apt install -y nodejs nginx
sudo npm i -g pm2
git clone https://github.com/<you>/busy-bee.git && cd busy-bee
cp .env.example .env && nano .env              # fill in (below)
npm run install:all && npm run build
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
```
Nginx forwards your domain to the app (`proxy_pass http://127.0.0.1:4000;`, `client_max_body_size 300m;`), then free HTTPS: `sudo apt install certbot python3-certbot-nginx && sudo certbot --nginx -d yourdomain.com`.
Updating later: `git pull && npm run install:all && npm run build && pm2 restart busybee`.

**Option D — Docker** (any Docker host): `docker compose up -d --build` uses the included `Dockerfile` / `docker-compose.yml` (it runs its own MongoDB; for production point `MONGODB_URI` at Atlas instead and keep the `uploads` volume).

### Environment variables for production

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | what the host asks for (Render/Railway set it automatically; VPS: `4000`) |
| `MONGODB_URI` | your Atlas connection string |
| `JWT_SECRET` | a long random string (keeps admin logins secure) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | first admin account (only used when the database has no users) |
| `SITE_URL` | `https://yourdomain.com` (canonical links, sitemap) |
| `NG_ALLOWED_HOSTS` | `yourdomain.com,www.yourdomain.com` (`*.onrender.com` and `*.busybeestudio.in` are already allowed in `client/angular.json`) |
| `UPLOADS_DIR` | path of the persistent disk/volume |
| `TRUST_PROXY` | `true` behind Render/Railway/Nginx (correct visitor IPs for rate limiting) |
| `NG_TRUST_PROXY_HEADERS` | `x-forwarded-proto,x-forwarded-for` behind a proxy (pages see the real `https://` address) |
| `NOINDEX` | `true` on a demo copy only — hides it from search engines |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | email for lead alerts and the thank-you auto-reply (e.g. Gmail app password: `smtp.gmail.com`, `465`, `true`) |
| `YOUTUBE_CHANNEL`, `YOUTUBE_API_KEY` (optional) | channel auto-sync; the API key gives exact "why can't it play" reasons and imports the whole channel |
| `MAX_IMAGE_PX`, `IMAGE_QUALITY`, `MAX_IMAGE_MB`, `MAX_VIDEO_MB` | upload limits (defaults are fine) |
| `WHATSAPP_*`, `VAPID_*` | optional WhatsApp auto-reply and admin-app notifications |

### Step 5 — Domain and go-live checklist

1. Point your domain's DNS to the host (Render/Railway show the records; VPS: an `A` record to the server IP). Turn on HTTPS.
2. Open `/admin/`, sign in, **change the password**.
3. Send a test enquiry → check Admin › Enquiries and your email.
4. Upload a test photo, add a film, check the website.
5. Admin › Films → **Check all videos**.
6. Submit `https://yourdomain.com/sitemap.xml` in Google Search Console.
7. Set up backups (below).

### Backups (important)
- **Database**: Atlas M0 has no automatic backups — run `mongodump --uri "<atlas uri>" --out backup-YYYY-MM-DD` weekly (or upgrade to a paid tier with backups).
- **Uploads**: copy the uploads disk/folder regularly (Render disk snapshots, VPS `rsync`/`tar`).

---

## Part 5 — Commands and maintenance

| Command | What it does |
|---|---|
| `npm run install:all` | install all dependencies |
| `npm run build` | build the website + admin |
| `npm start` | run everything (website, admin, API) |
| `npm run dev:api` / `dev:web` / `dev:admin` | development servers (auto-reload) |
| `npm run import-images` | copy any images still linked from the old WordPress site into `uploads/` |
| `npm run optimize-images` (`-- --dry` to preview) | re-compress any stored photo that is too large into WebP; fixes every reference |
| `npm run logo:transparent` | make a transparent copy of a logo exported on a solid box, and use it on the dark header |
| `npm run seed` | load the starter content (only for a new, empty database) |
| `npm run test-email -- you@example.com` | check the SMTP settings in `.env` by sending one real email |
| `npm run db:copy -- "<target uri>"` (`--replace` to overwrite) | copy the whole local database to another MongoDB (e.g. Atlas) |

**Troubleshooting**
- *Site up but "temporarily unavailable" / no content* → the database is unreachable: check `MONGODB_URI` and Atlas Network Access; the server reconnects on its own.
- *No emails* → the server log says at startup whether SMTP works ("✓ SMTP ready" or the exact error). Enquiries are always saved either way.
- *A film shows "hidden"* → Admin › Films › hidden: the reason is shown; fix in YouTube Studio, then **Check all videos**.
- *A photo is missing* → re-upload it in Media library and pick it again where it was used; `npm run import-images` reports missing old images.
- *Changes don't show* → hard-refresh the browser (Ctrl+F5). Content changes need no rebuild; code changes need `npm run build` and a restart.
