# Busy Bee Studio — website + admin portal (MEAN stack)

- **M**ongoDB stores all the content: pages, galleries, films, reviews, blog posts, media and enquiries.
- **E**xpress / Node serves the API, the uploads, the sitemap, the admin portal and the website from **one server**.
- **A**ngular 22 powers both apps: the public site is **server-side rendered** (good for SEO) and the admin portal lives at `/admin/`.

Every URL from the old busybeestudio.in works the same way (`/about-us/`, `/photography/commercial/`, `/komal-fenil/` …). Nothing redirects to the old WordPress site.

---

## 1. Run it on your computer

You need **Node.js 22.22.3+ or 24.15+** and **MongoDB**. Use any one of these for MongoDB:

| Option | How |
|---|---|
| **A. Docker** (easiest) | Install Docker Desktop, then run `docker compose up -d` in this folder. Skip steps 2–3 below. |
| **B. MongoDB Community** | Install it from mongodb.com (it runs as a service on `mongodb://127.0.0.1:27017`). |
| **C. MongoDB Atlas (free cloud)** | Create a free cluster and put its connection string in `.env` → `MONGODB_URI=`. |

Then:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run install:all         # install server and Angular dependencies
npm run build               # build the website and admin portal
npm start                   # start the app
```

Before starting, edit `.env` with a private `JWT_SECRET`, a strong initial `ADMIN_PASSWORD`, and your local MongoDB URI. Never commit `.env`. The launch scripts install dependencies/build the apps when their outputs are missing.

You can also double-click **`Start (Windows).bat`** or **`Start (Mac-Linux).command`**.

- Website: **http://localhost:4000/**
- Admin portal: **http://localhost:4000/admin/**

**First start.** The database is filled automatically with all of Busy Bee's real content (photos, films, reviews, blog posts, contact details). The terminal also prints the **admin email and password**. To choose your own password, set `ADMIN_PASSWORD` in `.env` before the first start. Change the password later under **Admin › Users**.

> "Cannot GET /photography/commercial/" means a dev server was started from the wrong folder (for example VS Code "Live Server"). Always start with `npm start`. It serves every route through Angular SSR.

---

## 2. What the admin portal manages

| Section | What you can do |
|---|---|
| **Dashboard** | New enquiries, totals, quick actions |
| **Enquiries** | Every form submission (home form, contact form, 60-second popup). Search, filter by status (new → contacted → quoted → booked), add private notes, WhatsApp the client in one click, export to CSV |
| **Pages & sections** | Text, images, background videos and **SEO title / description / share image** for every page: home hero, statement, stories grid, love-stories row, services, experience steps, behind-the-frame photos, photo booth, testimonial backgrounds, trust numbers, Instagram wall, FAQ, enquiry section, About, category pages, films pages, blog, contact |
| **Galleries** | Wedding, Pre Wedding, Commercial and New Born/Kids galleries. Upload many photos at once, drag to reorder, alt text for SEO, cover and hero images, publish or hide, URL slug |
| **Films** | Paste any YouTube link. Choose which films show on the home page and which sit at the top of each films page, and set the order |
| **Reviews & videos** | Written reviews and **video reviews** (YouTube / Shorts link or an uploaded MP4). As soon as one has a video, the home page review slider switches to video cards |
| **Blog** | Write posts (paragraphs, quotes, headings), set a cover, link a gallery, SEO fields, draft or published |
| **Media library** | Drag and drop photos and videos. Photos are auto-rotated, resized and converted to **WebP** in 480/960/1600 px sizes for fast loading. **"Import all remote images"** copies every photo still loading from the old WordPress site into this library and updates every page to use the local copies |
| **Settings** | Business name, phone, WhatsApp number and message, emails, address, **map pin (lat/lng)**, opening hours, Google/WedMeGood ratings, social links, **GA4 / GTM / Meta Pixel IDs**, and the enquiry-popup delay (seconds, or 0 to turn it off) |
| **Users** | Add admins (can change everything) or editors (content + enquiries only). Reset passwords |

Changes show on the website **immediately**. Pages render on request and the API cache is cleared on every save.

---

## 3. Website features

- Cinematic editorial design with the same look as v2.
- Photos only download when they scroll into view, then animate in (fade, rise, zoom, curtain or wipe), with a shimmer placeholder while they load. Responsive `srcset` for uploaded photos.
- **Enquiry popup** after 60 seconds on the site (counted across pages, once per visit, never after a submission). Every "Enquire" button opens the same popup.
- Header hides on scroll-down and returns on scroll-up. In the Stories section it stays fixed, and the filter row and the horizontal story row stick **exactly below its measured height**.
- **Real Google Map** (studio pin 19.0779896, 72.9069283) plus directions links, a glowing WhatsApp button, scroll-to-top, glitter buttons, a mobile Call/Enquire bar and a gallery lightbox with swipe.
- SEO: server-rendered HTML, a unique title/description/canonical per page, Open Graph and Twitter tags, JSON-LD (LocalBusiness with geo and hours, breadcrumbs, ImageGallery, BlogPosting, FAQ, ItemList), a dynamic `sitemap.xml` with image entries, `robots.txt`, and real 404 status codes.

---

## 4. Deploy (one Node server)

Pick one:

**Any VPS (Ubuntu) — PM2 + Nginx**

```bash
npm install --omit=dev
cp .env.example .env && nano .env      # MONGODB_URI, ADMIN_PASSWORD, SITE_URL, SMTP_* …
npm i -g pm2 && pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
```

Nginx: `proxy_pass http://127.0.0.1:4000;` with `proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` and `client_max_body_size 300m;` (for video uploads). Add HTTPS with certbot.

**Docker:** `docker compose up -d --build`. This runs MongoDB and the app, with uploads kept in `./uploads`.

**Azure App Service (Node 24):** set the startup command to `node server/index.mjs`, add the `.env` values as App Settings, and use MongoDB Atlas or Cosmos DB for MongoDB.

**Back up** the MongoDB database and the `uploads/` folder.

---

## 5. Developing

```bash
npm run install:all      # server + Angular packages
npm run dev:api          # API + SSR server on :4000 (auto-restart)
npm run dev:web          # Angular dev server on :4200, proxies /api → :4000
npm run dev:admin        # admin dev server on :4300
npm run build            # rebuild client/dist (web SSR + admin) after changing Angular code
npm run seed -- --force  # reset content to the original Busy Bee data (keeps users, enquiries, media)
```

```
server/           Express API, models, uploads, sitemap, seed data
  shared/sections.mjs   ← defines every editable page section (admin forms are generated from it)
client/projects/web     Angular SSR website
client/projects/admin   Angular admin portal
client/dist             pre-built output served by the Node server
```

The content schema is data-driven. To add a new editable field, add it in `server/shared/sections.mjs` and use it in the matching web template. The admin form updates itself.

**Notes**

- There are no customer **video reviews** on the studio's YouTube channel yet. Add them under **Reviews & videos**.
- Enquiry emails are only sent when `SMTP_*` is set in `.env`. Every enquiry is always saved in the admin **Enquiries** inbox.
