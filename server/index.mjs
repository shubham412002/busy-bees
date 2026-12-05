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
import { User, Project, Post, Setting } from "./models.mjs";
import { publicRouter, FILM_CATS } from "./routes/public.mjs";
import { adminRouter } from "./routes/admin.mjs";
import { runSeed } from "./seed/seed.mjs";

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

/* ---------- API ---------- */
app.use("/api/public", publicRouter);
app.use("/api/admin", adminRouter);
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));
app.use("/api", (err, req, res, next) => {
  const status = err.status || (err.name === "ValidationError" || err.name === "CastError" ? 400 : err.code === "LIMIT_FILE_SIZE" ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Something went wrong on the server." : err.message });
});

/* ---------- uploads ---------- */
fs.mkdirSync(CONFIG.uploadsDir, { recursive: true });
app.use("/uploads", express.static(CONFIG.uploadsDir, { maxAge: "30d", immutable: true, index: false, fallthrough: false }));

/* ---------- SEO files ---------- */
app.get("/robots.txt", (req, res) => res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${CONFIG.siteUrl}/sitemap.xml\n`));
app.get("/sitemap.xml", async (req, res, next) => {
  try {
    const [projects, posts] = await Promise.all([Project.find({ published: true }).lean(), Post.find({ published: true }).lean()]);
    const u = (loc, lastmod, pr, imgs = []) => `<url><loc>${CONFIG.siteUrl}${loc}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ""}<priority>${pr}</priority>${imgs.slice(0, 20).map((i) => `<image:image><image:loc>${(i.startsWith("/") ? CONFIG.siteUrl : "") + i.replace(/&/g, "&amp;")}</image:loc></image:image>`).join("")}</url>`;
    const statics = [["/", "1.0"], ["/about-us/", "0.9"], ["/contact-us/", "0.9"], ["/photography/wedding/", "0.9"], ["/photography/pre-wedding/", "0.9"], ["/photography/commercial/", "0.9"], ["/photography/newborn-kids-maternity/", "0.9"], ["/blog/", "0.8"], ...Object.keys(FILM_CATS).map((k) => [`/${k}/`, "0.8"])];
    const catPath = { wedding: "wedding", "pre-wedding": "pre-wedding", commercial: "commercial", kids: "newborn-kids-maternity" };
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[
      ...statics.map(([p, pr]) => u(p, null, pr)),
      ...projects.filter((p) => p.category === "pre-wedding" || p.category === "commercial").map((p) => u(`/photography/${catPath[p.category]}/${p.slug}/`, p.updatedAt, "0.7", p.images.map((i) => i.url))),
      ...projects.filter((p) => p.category === "wedding" || p.category === "kids").map((p) => u(`/photography/${catPath[p.category]}/`, p.updatedAt, "0.8", p.images.map((i) => i.url))),
      ...posts.map((p) => u(`/${p.slug}/`, p.updatedAt, "0.6", [p.cover].filter(Boolean)))
    ].join("\n")}\n</urlset>`;
    res.type("application/xml").send(xml);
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

await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
await ensureAdmin();
if (!(await Setting.findOne({ key: "site" }))) { console.log("  Empty database — loading the Busy Bee Studio content…"); await runSeed(); }
app.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`\n  Busy Bee Studio running\n    Website: http://localhost:${CONFIG.port}/\n    Admin:   http://localhost:${CONFIG.port}/admin/\n`);
});
