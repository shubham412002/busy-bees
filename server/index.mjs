import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { pathToFileURL } from "node:url";
import { CONFIG } from "./config.mjs";
import { User, Project, Post, Setting, Film } from "./models.mjs";
import { publicRouter, FILM_CATS } from "./routes/public.mjs";
import { adminRouter } from "./routes/admin.mjs";
import { runSeed } from "./seed/seed.mjs";
import { startAutoSync, LIVE_FILM } from "./lib/youtube.mjs";
import { HttpError } from "./lib/util.mjs";

const app = express();
app.set("trust proxy", CONFIG.trustProxy);
app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: false,            // Angular SSR inlines critical CSS; YouTube / Maps iframes are used
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}));
app.use(compression());
app.use(express.json({ limit: "2mb" }));
// demo/preview copy: keep it out of search results so it never competes with the real domain
if (CONFIG.noIndex) app.use((req, res, next) => { res.set("X-Robots-Tag", "noindex, nofollow"); next(); });

/* ---------- API ---------- */
// MongoDB down: answer at once with a clear 503 instead of hanging on mongoose's command buffer
app.use("/api", (req, res, next) => mongoose.connection.readyState === 1 ? next()
  : res.status(503).set("Retry-After", "15").json({ error: "The database is temporarily unavailable. Please try again in a minute." }));
app.use("/api/public", publicRouter);
app.use("/api/admin", adminRouter);
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));
app.use("/api", (err, req, res, next) => {
  const status = err.status || (err.name === "ValidationError" || err.name === "CastError" ? 400 : err.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) console.error(`  [api] ${req.method} ${req.originalUrl} → ${status}:`, err.stack || err);
  else if (err.type === "entity.parse.failed") return res.status(400).json({ error: "The request body is not valid JSON." });
  else if (err.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
  res.status(status).json({ error: status >= 500 && !(err instanceof HttpError) ? "Something went wrong on the server." : err.message });
});

/* ---------- uploads ---------- */
// fallthrough (not an error) for missing files: no ENOENT stack traces in the log. A missing responsive
// copy (photo-…-1200x800-w480.webp) is answered with the full-size file so the image still shows.
fs.mkdirSync(CONFIG.uploadsDir, { recursive: true });
const UPLOADS_ROOT = path.resolve(CONFIG.uploadsDir);
app.use("/uploads", express.static(UPLOADS_ROOT, { maxAge: "30d", immutable: true, index: false, fallthrough: true }), (req, res) => {
  const m = req.path.match(/^(\/.+)-w\d{3,4}\.webp$/);
  if (m && (req.method === "GET" || req.method === "HEAD")) {
    let rel; try { rel = decodeURIComponent(m[1]) + ".webp"; } catch { rel = ""; }
    const master = path.resolve(UPLOADS_ROOT, "." + rel);
    if (rel && master.startsWith(UPLOADS_ROOT + path.sep) && fs.existsSync(master)) return res.sendFile(master, { maxAge: "1h" });
  }
  res.status(404).type("text/plain").send("Not found");
});

/* ---------- SEO files ---------- */
app.get("/robots.txt", (req, res) => res.type("text/plain").send(CONFIG.noIndex ? "User-agent: *\nDisallow: /\n"
  : `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${CONFIG.siteUrl}/sitemap.xml\n`));
const xmlEsc = (v = "") => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
app.get("/sitemap.xml", async (req, res, next) => {
  try {
    const [projects, posts, films] = await Promise.all([Project.find({ published: true }).lean(), Post.find({ published: true }).lean(), Film.find(LIVE_FILM).sort({ order: 1 }).lean()]);
    const abs = (i) => (i.startsWith("/") ? CONFIG.siteUrl : "") + i;
    const vid = (f) => `<video:video><video:thumbnail_loc>https://i.ytimg.com/vi/${f.youtubeId}/hqdefault.jpg</video:thumbnail_loc><video:title>${xmlEsc(`${f.title} — ${f.type || "Film"} | Busy Bee Studio`)}</video:title><video:description>${xmlEsc(`${f.type || "Wedding film"} of ${f.title}, filmed by Busy Bee Studio, Mumbai.`)}</video:description><video:player_loc>https://www.youtube.com/embed/${f.youtubeId}</video:player_loc>${f.publishedAt ? `<video:publication_date>${new Date(f.publishedAt).toISOString()}</video:publication_date>` : ""}</video:video>`;
    const u = (loc, lastmod, pr, imgs = [], vids = []) => `<url><loc>${CONFIG.siteUrl}${loc}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ""}<priority>${pr}</priority>${imgs.slice(0, 20).map((i) => `<image:image><image:loc>${xmlEsc(abs(i))}</image:loc></image:image>`).join("")}${vids.map(vid).join("")}</url>`;
    const newest = (list) => list.reduce((a, x) => (!a || x.updatedAt > a ? x.updatedAt : a), null);
    const statics = [["/", "1.0"], ["/about-us/", "0.9"], ["/contact-us/", "0.9"], ["/photography/wedding/", "0.9"], ["/photography/pre-wedding/", "0.9"], ["/photography/commercial/", "0.9"], ["/photography/newborn-kids-maternity/", "0.9"], ["/blog/", "0.8"]];
    const filmPages = Object.keys(FILM_CATS).map((k) => { const fs_ = films.filter((f) => f.category === k); return u(`/${k}/`, newest(fs_), "0.8", [], fs_); });
    const catPath = { wedding: "wedding", "pre-wedding": "pre-wedding", commercial: "commercial", kids: "newborn-kids-maternity" };
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${[
      ...statics.map(([p, pr]) => u(p, p === "/" ? newest([...films, ...posts]) : null, pr)),
      ...filmPages,
      ...projects.filter((p) => p.category === "pre-wedding" || p.category === "commercial").map((p) => u(`/photography/${catPath[p.category]}/${p.slug}/`, p.updatedAt, "0.7", p.images.map((i) => i.url))),
      ...projects.filter((p) => p.category === "wedding" || p.category === "kids").map((p) => u(`/photography/${catPath[p.category]}/`, p.updatedAt, "0.8", p.images.map((i) => i.url))),
      ...posts.map((p) => u(`/${p.slug}/`, p.updatedAt, "0.6", [p.cover].filter(Boolean)))
    ].join("\n")}\n</urlset>`;
    res.set("Cache-Control", "public, max-age=3600").type("application/xml").send(xml);
  } catch (e) { next(e); }
});

/* ---------- admin portal (Angular SPA) ---------- */
if (fs.existsSync(CONFIG.adminDist)) {
  app.use("/admin", express.static(CONFIG.adminDist, { index: false, maxAge: "1h" }));
  app.get(/^\/admin(\/.*)?$/, (req, res) => res.sendFile(path.join(CONFIG.adminDist, "index.html")));
} else app.get(/^\/admin(\/.*)?$/, (req, res) => res.status(503).send("Admin portal is not built yet. Run: npm run build"));

/* ---------- public website (Angular SSR) ---------- */
const ssrEntry = path.join(CONFIG.webDist, "server/server.mjs");
if (fs.existsSync(ssrEntry)) {
  const { reqHandler } = await import(pathToFileURL(ssrEntry).href);
  app.use(reqHandler);
} else app.use((req, res) => res.status(503).send("Website is not built yet. Run: npm run build"));

/* ---------- start ---------- */
async function ensureAdmin() {
  if (await User.countDocuments({})) return;
  const password = CONFIG.adminPassword || crypto.randomBytes(9).toString("base64url");
  await User.create({ email: CONFIG.adminEmail, name: "Studio admin", role: "admin", passwordHash: await bcrypt.hash(password, 11) });
  console.log(`\n  ✓ Created first admin user\n    email:    ${CONFIG.adminEmail}\n    password: ${CONFIG.adminPassword ? "(from ADMIN_PASSWORD)" : password}\n    → change it after logging in (Admin › Users)\n`);
}

// Mongo dropping out *after* startup must not crash the process — without a listener here, an
// unhandled 'error' event on the connection would throw and take the whole server down.
mongoose.connection.on("error", (e) => console.error("  MongoDB connection error:", e.message));
mongoose.connection.on("disconnected", () => console.error("  MongoDB disconnected — API requests will fail until it reconnects."));
mongoose.connection.on("reconnected", () => console.log("  MongoDB reconnected."));

process.on("unhandledRejection", (e) => console.error("  Unhandled promise rejection:", e?.stack || e));
process.on("uncaughtException", (e) => console.error("  Uncaught exception:", e?.stack || e));

// The web server starts even when MongoDB is unreachable (the API answers 503 meanwhile) and keeps
// retrying in the background, instead of exiting and leaving the whole site down.
const safeUri = String(CONFIG.mongoUri).replace(/\/\/[^@/]*@/, "//***@");
async function connectDb(attempt = 1) {
  try {
    await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
    console.log(`  ✓ Connected to MongoDB (${safeUri})`);
    await ensureAdmin();
    if (!(await Setting.findOne({ key: "site" }))) { console.log("  Empty database — loading the Busy Bee Studio content…"); await runSeed(); }
    startAutoSync(); // checks every film + imports new YouTube uploads (YOUTUBE_SYNC_HOURS, default 6)
  } catch (e) {
    const wait = Math.min(60, 5 * attempt);
    console.error(`  ✗ Could not connect to MongoDB at ${safeUri}: ${e.message}\n    Retrying in ${wait}s — start MongoDB or fix MONGODB_URI in .env.`);
    setTimeout(() => connectDb(attempt + 1), wait * 1000).unref?.();
  }
}
app.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`\n  Busy Bee Studio running\n    Website: http://localhost:${CONFIG.port}/\n    Admin:   http://localhost:${CONFIG.port}/admin/\n`);
  connectDb();
});
