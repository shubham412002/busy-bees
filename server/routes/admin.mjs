import express from "express";
import multer from "multer";
import bcrypt from "bcryptjs";
import { CONFIG } from "../config.mjs";
import { Setting, Page, Project, Film, Review, Post, Media, Enquiry, User } from "../models.mjs";
import { asyncH, requireAuth, requireAdmin, signToken, rateLimit, slugify, youtubeId, clean, HttpError } from "../lib/util.mjs";
import { saveImage, saveFile, importRemote, importAllRemote, removeMediaFiles } from "../lib/media.mjs";
import { SECTION_DEFS, SETTINGS_DEF } from "../shared/sections.mjs";
import { syncChannel, checkAllFilms, checkVideoDetail, lastSync } from "../lib/youtube.mjs";
import * as push from "../lib/push.mjs";
import { bustCache, getSettings, FILM_CATS, PHOTO_CATS } from "./public.mjs";

export const adminRouter = express.Router();

// a fixed dummy hash so a "no such user" login takes the same time as a wrong-password one (no email-enumeration-by-timing)
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 11);

/* ---------------- auth ---------------- */
adminRouter.post("/auth/login", rateLimit({ windowMs: 15 * 60_000, max: 12, message: "Too many login attempts. Try again in 15 minutes." }), asyncH(async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim(), password = String(req.body?.password || "");
  const u = await User.findOne({ email });
  const ok = await bcrypt.compare(password, u?.passwordHash || DUMMY_HASH);
  if (!u || !ok) return res.status(401).json({ error: "Wrong email or password." });
  u.lastLogin = new Date(); await u.save();
  res.json({ token: signToken(u), user: { id: u._id, email: u.email, name: u.name, role: u.role } });
}));

adminRouter.use(requireAuth);
// any write clears the public cache so the website updates immediately
adminRouter.use((req, res, next) => { if (req.method !== "GET") res.on("finish", () => res.statusCode < 400 && bustCache()); next(); });

adminRouter.get("/auth/me", (req, res) => res.json({ user: req.user }));
adminRouter.post("/auth/password", asyncH(async (req, res) => {
  const u = await User.findById(req.user.sub);
  if (!u || !(await bcrypt.compare(String(req.body?.current || ""), u.passwordHash))) return res.status(400).json({ error: "Current password is incorrect." });
  const next = String(req.body?.next || "");
  if (next.length < 8) return res.status(400).json({ error: "New password must be at least 8 characters." });
  u.passwordHash = await bcrypt.hash(next, 11); await u.save();
  res.json({ ok: true });
}));

/* ---------------- schema + dashboard ---------------- */
adminRouter.get("/schema", (req, res) => res.json({ sections: SECTION_DEFS, settings: SETTINGS_DEF, filmCats: FILM_CATS, photoCats: PHOTO_CATS }));

adminRouter.get("/stats", asyncH(async (req, res) => {
  const since = new Date(Date.now() - 30 * 864e5);
  const [enqNew, enq30, enqTotal, projects, images, films, reviews, posts, media, recent] = await Promise.all([
    Enquiry.countDocuments({ status: "new" }), Enquiry.countDocuments({ createdAt: { $gte: since } }), Enquiry.countDocuments({}),
    Project.countDocuments({}), Project.find({}).select("images").lean(),
    Film.countDocuments({}), Review.countDocuments({}), Post.countDocuments({}), Media.countDocuments({}),
    Enquiry.find({}).sort({ createdAt: -1 }).limit(6).lean()
  ]);
  res.json({ enqNew, enq30, enqTotal, projects, images: images.reduce((a, p) => a + (p.images?.length || 0), 0), films, reviews, posts, media, recent });
}));

/* ---------------- settings ---------------- */
adminRouter.get("/settings", asyncH(async (req, res) => res.json(await getSettings())));
adminRouter.put("/settings", requireAdmin, asyncH(async (req, res) => {
  const data = clean(req.body || {});
  await Setting.updateOne({ key: "site" }, { $set: { data } }, { upsert: true });
  res.json(data);
}));

/* ---------------- generic CRUD ---------------- */
function crud(path, Model, { sort = { order: 1, createdAt: -1 }, filters = [], prepare = (d) => d, search = [] } = {}) {
  adminRouter.get(`/${path}`, asyncH(async (req, res) => {
    const q = {};
    for (const f of filters) if (req.query[f]) q[f] = String(req.query[f]);
    let rows = await Model.find(q).sort(sort).lean();
    const s = String(req.query.q || "").toLowerCase().trim();
    if (s && search.length) rows = rows.filter((r) => search.some((k) => String(r[k] || "").toLowerCase().includes(s)));
    res.json(rows);
  }));
  adminRouter.get(`/${path}/:id`, asyncH(async (req, res) => {
    const d = await Model.findById(req.params.id).lean();
    if (!d) throw new HttpError(404, "Not found");
    res.json(d);
  }));
  adminRouter.post(`/${path}`, asyncH(async (req, res) => {
    const body = await prepare(clean(req.body || {}), null);
    if (body.order === undefined && Model.schema.path("order")) {
      const last = await Model.findOne(filters[0] && body[filters[0]] ? { [filters[0]]: body[filters[0]] } : {}).sort({ order: -1 }).lean();
      body.order = (last?.order ?? -1) + 1;
    }
    res.status(201).json(await Model.create(body));
  }));
  adminRouter.put(`/${path}/:id`, asyncH(async (req, res) => {
    const body = clean(req.body || {}); delete body._id; delete body.createdAt; delete body.updatedAt;
    const prepared = await prepare(body, req.params.id);
    const d = await Model.findByIdAndUpdate(req.params.id, { $set: prepared }, { new: true, runValidators: true }).lean();
    if (!d) throw new HttpError(404, "Not found");
    res.json(d);
  }));
  adminRouter.delete(`/${path}/:id`, asyncH(async (req, res) => {
    await Model.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  }));
  adminRouter.post(`/${path}/reorder`, asyncH(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    await Promise.all(ids.map((id, i) => Model.updateOne({ _id: id }, { $set: { order: i } })));
    res.json({ ok: true });
  }));
}

const uniqueSlug = (Model, extra = {}) => async (b, id) => {
  if (b.title && !b.slug) b.slug = slugify(b.title);
  if (b.slug) {
    b.slug = slugify(b.slug);
    const clash = await Model.findOne({ slug: b.slug, ...extra(b) }).lean();
    if (clash && String(clash._id) !== String(id)) throw new HttpError(400, `The URL "${b.slug}" is already used — choose another.`);
  }
  return b;
};
function extra(fn) { return fn; }

crud("projects", Project, { filters: ["category"], search: ["title", "slug"], prepare: uniqueSlug(Project, extra((b) => (b.category ? { category: b.category } : {}))) });
/* films ↔ YouTube: pull new channel uploads + hide videos that can't play (must be above the generic /films/:id route) */
adminRouter.get("/films/youtube", asyncH(async (req, res) => {
  const [counts, last] = await Promise.all([Film.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]), Promise.resolve(lastSync())]);
  res.json({ counts: Object.fromEntries(counts.map((c) => [c._id || "unknown", c.n])), last, channel: CONFIG.youtube.channel, apiKey: !!CONFIG.youtube.apiKey, autoSyncHours: CONFIG.youtube.autoSyncHours });
}));
adminRouter.post("/films/youtube/sync", asyncH(async (req, res) => {
  try { res.json(await syncChannel()); } catch (e) { throw new HttpError(502, `YouTube sync failed: ${e.message}`); }
}));
adminRouter.post("/films/youtube/check", asyncH(async (req, res) => res.json(await checkAllFilms())));
crud("films", Film, { filters: ["category", "status"], search: ["title", "type", "youtubeId"], prepare: async (b, id) => {
  if (b.youtubeId !== undefined) {
    const yt = youtubeId(b.youtubeId); if (!yt) throw new HttpError(400, "Paste a valid YouTube link or 11-character video ID.");
    b.youtubeId = yt;
    const prev = id ? await Film.findById(id).select("youtubeId").lean() : null;
    if (!prev || prev.youtubeId !== yt) {
      const { status, reason } = await checkVideoDetail(yt);
      if (status === "unavailable") throw new HttpError(400, `That video is deleted or the link is wrong (${reason}).`);
      if (status === "no-embed") throw new HttpError(400, `That video can't play on other websites (${reason}). In YouTube Studio open the video › Show more › make it Public and tick “Allow embedding”, then try again.`);
      b.status = status; b.statusReason = reason || ""; b.checkedAt = new Date();
      if (!id) { const dup = await Film.findOne({ youtubeId: yt }).lean(); if (dup) throw new HttpError(400, `This video is already in Films (“${dup.title}”, ${FILM_CATS[dup.category]}).`); }
    }
  }
  return b;
}});
crud("reviews", Review, { search: ["name", "text"], prepare: async (b) => { if (b.youtubeId) b.youtubeId = youtubeId(b.youtubeId) || ""; return b; } });
crud("posts", Post, { sort: { date: -1, createdAt: -1 }, search: ["title", "slug"], prepare: uniqueSlug(Post, extra(() => ({}))) });
crud("enquiries", Enquiry, { sort: { createdAt: -1 }, filters: ["status"], search: ["name", "lastName", "email", "phone", "location", "eventType"] });

/* pages: addressed by key; ensure a doc exists for every defined page */
adminRouter.get("/pages", asyncH(async (req, res) => {
  const docs = await Page.find({}).lean();
  res.json(Object.entries(SECTION_DEFS).map(([key, def]) => ({ key, label: def.label, updatedAt: docs.find((d) => d.key === key)?.updatedAt || null })));
}));
adminRouter.get("/pages/:key", asyncH(async (req, res) => {
  const key = String(req.params.key);
  if (!SECTION_DEFS[key]) throw new HttpError(404, "Unknown page");
  const d = (await Page.findOne({ key }).lean()) || { key, seo: {}, hero: {}, sections: {} };
  res.json({ ...d, def: SECTION_DEFS[key] });
}));
adminRouter.put("/pages/:key", asyncH(async (req, res) => {
  const key = String(req.params.key);
  if (!SECTION_DEFS[key]) throw new HttpError(404, "Unknown page");
  const b = clean(req.body || {});
  const d = await Page.findOneAndUpdate({ key }, { $set: { key, label: SECTION_DEFS[key].label, seo: b.seo || {}, hero: b.hero || {}, sections: b.sections || {} } }, { upsert: true, new: true }).lean();
  res.json(d);
}));

/* enquiries CSV */
adminRouter.get("/enquiries-export.csv", asyncH(async (req, res) => {
  const rows = await Enquiry.find(req.query.status ? { status: String(req.query.status) } : {}).sort({ createdAt: -1 }).lean();
  const cols = ["createdAt", "status", "name", "lastName", "phone", "email", "eventType", "date", "endDate", "location", "guests", "story", "notes", "form", "page"];
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="busybee-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send("﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => q(c === "createdAt" ? new Date(r.createdAt).toISOString() : r[c])).join(","))].join("\n"));
}));

/* ---------------- users ---------------- */
adminRouter.get("/users", requireAdmin, asyncH(async (req, res) => res.json(await User.find({}).select("-passwordHash").sort({ createdAt: 1 }).lean())));
adminRouter.post("/users", requireAdmin, asyncH(async (req, res) => {
  const email = String(req.body?.email || "").toLowerCase().trim(), password = String(req.body?.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email.");
  if (password.length < 8) throw new HttpError(400, "Password must be at least 8 characters.");
  if (await User.findOne({ email })) throw new HttpError(400, "A user with this email already exists.");
  const u = await User.create({ email, name: String(req.body?.name || ""), role: req.body?.role === "editor" ? "editor" : "admin", passwordHash: await bcrypt.hash(password, 11) });
  res.status(201).json({ _id: u._id, email: u.email, name: u.name, role: u.role });
}));
adminRouter.put("/users/:id", requireAdmin, asyncH(async (req, res) => {
  const set = {};
  if (req.body?.name !== undefined) set.name = String(req.body.name);
  if (req.body?.role) set.role = req.body.role === "editor" ? "editor" : "admin";
  if (req.body?.password) { if (String(req.body.password).length < 8) throw new HttpError(400, "Password must be at least 8 characters."); set.passwordHash = await bcrypt.hash(String(req.body.password), 11); }
  res.json(await User.findByIdAndUpdate(req.params.id, { $set: set }, { new: true }).select("-passwordHash").lean());
}));
adminRouter.delete("/users/:id", requireAdmin, asyncH(async (req, res) => {
  if (String(req.params.id) === String(req.user.sub)) throw new HttpError(400, "You can't delete yourself.");
  if ((await User.countDocuments({})) <= 1) throw new HttpError(400, "At least one user is required.");
  await User.deleteOne({ _id: req.params.id }); res.json({ ok: true });
}));

/* ---------------- media ---------------- */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: CONFIG.maxVideoMb * 1024 * 1024, files: 30 } });
adminRouter.get("/media", asyncH(async (req, res) => {
  const q = {}; if (req.query.type) q.type = String(req.query.type);
  let rows = await Media.find(q).sort({ createdAt: -1 }).lean();
  const s = String(req.query.q || "").toLowerCase(); if (s) rows = rows.filter((m) => (m.filename + " " + m.alt).toLowerCase().includes(s));
  res.json(rows);
}));
adminRouter.post("/media", upload.array("files", 30), asyncH(async (req, res) => {
  const out = [], errors = [];
  for (const f of req.files || []) {
    try {
      if (/^image\/(jpeg|png|webp|avif|gif|heic|heif|tiff)$/.test(f.mimetype)) {
        if (f.size > CONFIG.maxImageMb * 1024 * 1024) throw new Error(`Image is larger than ${CONFIG.maxImageMb} MB`);
        out.push(await saveImage(f.buffer, f.originalname, String(req.body?.alt || "")));
      } else if (/^video\/(mp4|webm|quicktime)$/.test(f.mimetype)) out.push(await saveFile(f.buffer, f.originalname, f.mimetype));
      else if (f.mimetype === "application/pdf") out.push(await saveFile(f.buffer, f.originalname, f.mimetype));
      else throw new Error("Unsupported file type");
    } catch (e) { errors.push({ file: f.originalname, error: e.message }); }
  }
  res.status(out.length ? 201 : 400).json({ items: out, errors });
}));
adminRouter.put("/media/:id", asyncH(async (req, res) => res.json(await Media.findByIdAndUpdate(req.params.id, { $set: { alt: String(req.body?.alt || "") } }, { new: true }).lean())));
adminRouter.delete("/media/:id", asyncH(async (req, res) => {
  const m = await Media.findById(req.params.id).lean();
  if (m) { await removeMediaFiles(m); await Media.deleteOne({ _id: m._id }); }
  res.json({ ok: true });
}));
adminRouter.post("/media/import", asyncH(async (req, res) => {
  const url = String(req.body?.url || "");
  if (!/^https?:\/\//.test(url) || url.length > 2000) throw new HttpError(400, "Enter a full image URL (https://…).");
  let m;
  try { m = await importRemote(url, String(req.body?.alt || "").slice(0, 300)); }
  catch (e) { throw new HttpError(400, e.message || "Could not download an image from that link."); } // show the reason, not a generic 500
  res.status(201).json(m);
}));

/* ---------------- push notifications (installable admin app) ---------------- */
adminRouter.get("/push/key", asyncH(async (req, res) => res.json({ key: await push.publicKey() })));
adminRouter.post("/push/subscribe", asyncH(async (req, res) => {
  await push.subscribe(req.body?.subscription, String(req.user.sub), String(req.headers["user-agent"] || ""));
  res.json({ ok: true });
}));
adminRouter.post("/push/unsubscribe", asyncH(async (req, res) => { await push.unsubscribe(req.body?.endpoint); res.json({ ok: true }); }));
adminRouter.post("/push/test", asyncH(async (req, res) => res.json(await push.pushAll({ title: "Busy Bee Admin", body: "Notifications are working." }, { user: String(req.user.sub) }))));

/**
 * Copy every remote image used anywhere on the site (e.g. the old WordPress uploads)
 * into the local media library and rewrite the references. Safe to run repeatedly.
 */
adminRouter.post("/media/import-all", requireAdmin, asyncH(async (req, res) => {
  const host = String(req.body?.host || "busybeestudio.in/wp-content");
  const r = await importAllRemote(host);
  res.json({ imported: r.imported, documentsUpdated: r.documentsUpdated, errors: Object.values(r.failedReasons).slice(0, 20) });
}));
