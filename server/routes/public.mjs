import express from "express";
import { Setting, Page, Project, Film, Review, Post, Enquiry } from "../models.mjs";
import { asyncH, bodyToHtml, rateLimit, clean } from "../lib/util.mjs";
import { notifyEnquiry, autoReply } from "../lib/mail.mjs";
import { pushLead } from "../lib/push.mjs";
import { LIVE_FILM } from "../lib/youtube.mjs";

export const NAV = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about-us/" },
  { label: "Photography", children: [
    { label: "Pre Wedding", href: "/photography/pre-wedding/" }, { label: "Wedding", href: "/photography/wedding/" },
    { label: "Commercial", href: "/photography/commercial/" }, { label: "New Born, Kid's & Maternity", href: "/photography/newborn-kids-maternity/" }] },
  { label: "Films", children: [
    { label: "Highlights", href: "/highlights/" }, { label: "Wedding Teasers", href: "/wedding-teasers/" },
    { label: "Pre Wedding Films", href: "/pre-wedding-films/" }, { label: "Miscellaneous Films", href: "/miscellaneous-films/" }] },
  { label: "Blog", href: "/blog/" },
  { label: "Contact Us", href: "/contact-us/" }
];
export const FILM_CATS = { highlights: "Highlights", "wedding-teasers": "Wedding Teasers", "pre-wedding-films": "Pre Wedding Films", "miscellaneous-films": "Miscellaneous Films" };
export const PHOTO_CATS = { wedding: "Wedding", "pre-wedding": "Pre Wedding", commercial: "Commercial", kids: "New Born, Kid's & Maternity" };

/* ---------- tiny response cache, cleared on every admin change ---------- */
const cache = new Map();
export const bustCache = () => cache.clear();
const cached = (key, ttl, fn) => async () => {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.val;
  const val = await fn();
  cache.set(key, { val, exp: Date.now() + ttl });
  return val;
};

export async function getSettings() {
  return cached("settings", 60_000, async () => (await Setting.findOne({ key: "site" }).lean())?.data || {})();
}
const publicSettings = (s) => { const { notifyEmail, ...rest } = s; return rest; };
const getPage = (key) => Page.findOne({ key }).lean();
const coverOf = (p) => p.cover || p.images?.[0]?.url || "";

export const publicRouter = express.Router();

publicRouter.get("/site", asyncH(async (req, res) => {
  res.json(await cached("site", 30_000, async () => ({ settings: publicSettings(await getSettings()), nav: NAV }))());
}));

publicRouter.get("/home", asyncH(async (req, res) => {
  res.json(await cached("home", 30_000, async () => {
    const [page, films, counts, reviews, posts] = await Promise.all([
      getPage("home"),
      Film.find({ ...LIVE_FILM, featured: true }).sort({ order: 1 }).limit(6).lean(),
      Film.aggregate([{ $match: LIVE_FILM }, { $group: { _id: "$category", n: { $sum: 1 } } }]),
      Review.find({ published: true, featured: true }).sort({ order: 1 }).lean(),
      Post.find({ published: true }).sort({ date: -1, createdAt: -1 }).limit(6).lean()
    ]);
    // top up the home film strip with the newest uploads, so new channel videos appear without admin work
    if (films.length < 6) {
      const more = await Film.find({ ...LIVE_FILM, featured: { $ne: true } }).sort({ publishedAt: -1, createdAt: -1 }).limit(6 - films.length).lean();
      films.push(...more);
    }
    const projects = await Project.find({ published: true }).select("category slug cover images").lean();
    const postCards = posts.map((p) => postCard(p, projects));
    return { page, films, filmCats: Object.entries(FILM_CATS).map(([k, t]) => ({ key: k, title: t, count: counts.find((c) => c._id === k)?.n || 0 })), reviews, posts: postCards };
  })());
}));

publicRouter.get("/page/:key", asyncH(async (req, res) => {
  const page = await getPage(String(req.params.key));
  if (!page) return res.status(404).json({ error: "Not found" });
  res.json(page);
}));

publicRouter.get("/reviews", asyncH(async (req, res) => {
  res.json(await cached("reviews", 30_000, () => Review.find({ published: true }).sort({ order: 1 }).lean())());
}));

/* Photography: category listing (with ?images=1 for full galleries — wedding / kids pages) */
publicRouter.get("/projects/:category", asyncH(async (req, res) => {
  const cat = String(req.params.category);
  if (!PHOTO_CATS[cat]) return res.status(404).json({ error: "Not found" });
  const withImages = req.query.images === "1";
  res.json(await cached(`projects:${cat}:${withImages}`, 30_000, async () => {
    const [page, projects] = await Promise.all([getPage(cat), Project.find({ category: cat, published: true }).sort({ order: 1 }).lean()]);
    return { page, title: PHOTO_CATS[cat], projects: projects.map((p) => ({ slug: p.slug, title: p.title, kind: p.kind, story: p.story, cover: coverOf(p), hero: p.hero || coverOf(p), count: p.images.length, ...(withImages ? { images: p.images } : {}) })) };
  })());
}));

publicRouter.get("/projects/:category/:slug", asyncH(async (req, res) => {
  const cat = String(req.params.category), slug = String(req.params.slug);
  const list = await Project.find({ category: cat, published: true }).sort({ order: 1 }).lean();
  const i = list.findIndex((p) => p.slug === slug);
  if (i < 0) return res.status(404).json({ error: "Not found" });
  const p = list[i], n = list[(i + 1) % list.length];
  res.json({ project: { ...p, cover: coverOf(p), hero: p.hero || coverOf(p) }, category: cat, categoryTitle: PHOTO_CATS[cat], next: n && n.slug !== p.slug ? { slug: n.slug, title: n.title, cover: coverOf(n) } : null });
}));

/* Films */
publicRouter.get("/films/:category", asyncH(async (req, res) => {
  const cat = String(req.params.category);
  if (!FILM_CATS[cat]) return res.status(404).json({ error: "Not found" });
  res.json(await cached(`films:${cat}`, 30_000, async () => {
    const [page, films, counts] = await Promise.all([getPage(cat), Film.find({ ...LIVE_FILM, category: cat }).sort({ order: 1 }).lean(),
      Film.aggregate([{ $match: LIVE_FILM }, { $group: { _id: "$category", n: { $sum: 1 } } }])]);
    return { page, key: cat, title: FILM_CATS[cat], pinned: films.filter((f) => f.pinned), more: films.filter((f) => !f.pinned),
      others: Object.entries(FILM_CATS).filter(([k]) => k !== cat).map(([k, t]) => ({ key: k, title: t, count: counts.find((c) => c._id === k)?.n || 0 })) };
  })());
}));

/* Blog */
function postCard(p, projects) {
  const pr = p.project?.slug ? projects.find((x) => x.category === p.project.category && x.slug === p.project.slug) : null;
  return { slug: p.slug, title: p.title, category: p.category, date: p.date, excerpt: p.excerpt, cover: p.cover || (pr ? coverOf(pr) : "") };
}
publicRouter.get("/posts", asyncH(async (req, res) => {
  res.json(await cached("posts", 30_000, async () => {
    const [page, posts, projects] = await Promise.all([getPage("blog"), Post.find({ published: true }).sort({ date: -1, createdAt: -1 }).lean(), Project.find({ published: true }).select("category slug cover images").lean()]);
    return { page, posts: posts.map((p) => postCard(p, projects)) };
  })());
}));
publicRouter.get("/posts/:slug", asyncH(async (req, res) => {
  const posts = await Post.find({ published: true }).sort({ date: -1, createdAt: -1 }).lean();
  const i = posts.findIndex((p) => p.slug === String(req.params.slug));
  if (i < 0) return res.status(404).json({ error: "Not found" });
  const p = posts[i];
  const pr = p.project?.slug ? await Project.findOne({ category: p.project.category, slug: p.project.slug, published: true }).lean() : null;
  const projects = pr ? [pr] : [];
  const gallery = p.gallery?.length ? p.gallery : (pr ? pr.images.slice(0, 12) : []);
  const n = posts[(i + 1) % posts.length];
  const allProjects = await Project.find({ published: true }).select("category slug cover images").lean();
  res.json({
    post: { ...p, cover: p.cover || (pr ? coverOf(pr) : ""), bodyHtml: bodyToHtml(p.body || (pr ? pr.story : "")) },
    gallery, galleryHref: pr ? `/photography/${pr.category}/${pr.slug}/` : null,
    next: n && n.slug !== p.slug ? postCard(n, allProjects) : null
  });
  void projects;
}));

/* Date availability hint on the enquiry form (Admin › Settings › Bookings) */
publicRouter.get("/availability", asyncH(async (req, res) => {
  const date = String(req.query.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.json({ status: "" });
  const settings = await getSettings();
  const max = +settings.maxEventsPerDay || 0;
  const blocked = String(settings.blockedDates || "").split(",").map((d) => d.trim()).filter(Boolean);
  if (blocked.includes(date)) return res.json({ status: "booked" });
  if (!max) return res.json({ status: "" }); // feature not configured — no hint
  const count = await Enquiry.countDocuments({ date, status: { $ne: "spam" } });
  res.json({ status: count >= max ? "booked" : count >= max - 1 ? "limited" : "available" });
}));

/* Enquiries */
const LIMITS = { name: 120, lastName: 120, email: 200, phone: 40, eventType: 60, date: 20, endDate: 20, location: 200, guests: 10, story: 4000, service: 80, form: 20, page: 500 };
publicRouter.post("/enquiries", rateLimit({ windowMs: 10 * 60_000, max: 8, message: "You've sent a few enquiries already — we'll be in touch soon, or WhatsApp us." }), asyncH(async (req, res) => {
  const b = clean(req.body || {});
  // honeypot only: a real visitor (even one using browser autofill) can legitimately submit in well under a
  // second, so timing was dropped as a signal — it silently discarded genuine leads with a false "success".
  if (b.company) return res.json({ ok: true });
  const d = {};
  // only plain strings/numbers are accepted; control characters and HTML tags are stripped
  const tidy = (v, max) => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/<[^>]*>/g, "").trim().slice(0, max);
  for (const [k, max] of Object.entries(LIMITS)) if (typeof b[k] === "string" || typeof b[k] === "number") d[k] = tidy(b[k], max);
  const digits = (d.phone || "").replace(/\D/g, "");
  if (!d.name || d.name.length < 2) return res.status(400).json({ error: "Please tell us your name.", field: "name" });
  if (/https?:\/\/|www\./i.test(d.name)) return res.status(400).json({ error: "Please enter just your name.", field: "name" });
  if (digits.length < 10 || digits.length > 13 || /^(\d)\1+$/.test(digits)) return res.status(400).json({ error: "Please enter a valid phone number.", field: "phone" });
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return res.status(400).json({ error: "Please check your email address.", field: "email" });
  if (!d.eventType) return res.status(400).json({ error: "Please choose an event type.", field: "eventType" });
  for (const k of ["date", "endDate"]) if (d[k] && !/^\d{4}-\d{2}-\d{2}$/.test(d[k])) return res.status(400).json({ error: "Please pick the date from the calendar.", field: k });
  if (d.date && d.endDate && d.endDate < d.date) return res.status(400).json({ error: "The end date is before the start date.", field: "endDate" });
  // same phone within 10 minutes (double-click, back-and-resubmit): don't create a duplicate lead or send emails twice
  const dupe = await Enquiry.findOne({ phone: d.phone, createdAt: { $gt: new Date(Date.now() - 10 * 60_000) } }).select("_id").lean();
  if (dupe) return res.status(201).json({ ok: true, id: dupe._id });
  // link-stuffed messages are kept (Admin › Leads, marked spam) but trigger no emails or notifications
  const links = ((d.story || "") + " " + (d.location || "")).match(/https?:\/\/|www\./gi)?.length || 0;
  const spam = links > 2 || /\b(viagra|casino|crypto ?invest|seo services|backlinks?)\b/i.test(d.story || "");
  const enq = await Enquiry.create({ ...d, ...(spam ? { status: "spam" } : {}), ip: req.ip, ua: String(req.headers["user-agent"] || "").slice(0, 300) });
  if (spam) { console.warn(`  [enquiry] marked as spam: ${enq._id}`); return res.status(201).json({ ok: true, id: enq._id }); }
  const settings = await getSettings();
  notifyEnquiry(enq, settings).catch((e) => console.error("notifyEnquiry failed:", e));
  autoReply(enq, settings).then((r) => r.length && console.log(`  [enquiry ${enq._id}] auto-reply: ${r.join(", ")}`)).catch((e) => console.error("autoReply failed:", e));
  pushLead(enq).catch((e) => console.error("pushLead failed:", e));
  res.status(201).json({ ok: true, id: enq._id });
}));
