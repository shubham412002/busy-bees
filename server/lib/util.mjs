import jwt from "jsonwebtoken";
import { CONFIG } from "../config.mjs";

export const slugify = (s = "") => String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const youtubeId = (v = "") => {
  v = String(v).trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  const m = v.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : "";
};

export const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

/* ---------- auth ---------- */
export const signToken = (u) => jwt.sign({ sub: String(u._id), email: u.email, role: u.role, name: u.name }, CONFIG.jwtSecret, { expiresIn: CONFIG.jwtExpires });
export function requireAuth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Please log in." });
  let claims;
  try { claims = jwt.verify(token, CONFIG.jwtSecret); }
  catch { return res.status(401).json({ error: "Your session has expired. Please log in again." }); }
  // a removed user (or a changed role) takes effect within a minute, not after the 7-day token expires
  userCheck(claims.sub).then((u) => {
    if (!u) return res.status(401).json({ error: "Your account no longer exists. Please log in again." });
    req.user = { ...claims, role: u.role }; next();
  }).catch(next);
}
const userCache = new Map();
async function userCheck(id) {
  const hit = userCache.get(id);
  if (hit && hit.exp > Date.now()) return hit.u;
  const { User } = await import("../models.mjs");
  const u = await User.findById(id).select("role").lean().catch(() => null);
  userCache.set(id, { u, exp: Date.now() + 60_000 });
  return u;
}
export const forgetUser = (id) => userCache.delete(String(id));
export const requireAdmin = (req, res, next) => req.user?.role === "admin" ? next() : res.status(403).json({ error: "Only admins can do this." });

/* ---------- tiny in-memory rate limiter ---------- */
export function rateLimit({ windowMs = 60_000, max = 10, message = "Too many requests, please try again shortly." } = {}) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = req.ip + req.path; const now = Date.now();
    const h = hits.get(k) || { n: 0, reset: now + windowMs };
    if (h.reset < now) { h.n = 0; h.reset = now + windowMs; }
    h.n++; hits.set(k, h);
    if (h.n > max) return res.status(429).json({ error: message });
    next();
  };
}

/* ---------- blog body: plain text → safe HTML ---------- */
export const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function bodyToHtml(text = "") {
  return String(text).replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");
    if (b.startsWith("## ")) return `<h2>${inline(b.slice(3))}</h2>`;
    if (b.startsWith("> ")) return `<blockquote>${inline(b.replace(/^> ?/gm, ""))}</blockquote>`;
    return `<p>${inline(b)}</p>`;
  }).join("");
}

/* set a value by dotted path (settings editor) */
export function setPath(obj, path, val) {
  const ks = path.split("."); let o = obj;
  ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== "object" || o[k] === null) o[k] = {}; o = o[k]; });
  o[ks.at(-1)] = val;
}

/* strip anything that isn't a plain value (defence against operator injection in filters) */
const BAD_KEY = (k) => k.startsWith("$") || k === "__proto__" || k === "constructor" || k === "prototype";
export const clean = (v) => Array.isArray(v) ? v.map(clean)
  : v && typeof v === "object" && !(v instanceof Date) ? Object.fromEntries(Object.entries(v).filter(([k]) => !BAD_KEY(k)).map(([k, x]) => [k, clean(x)])) : v;
