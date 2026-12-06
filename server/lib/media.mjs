import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import sharp from "sharp";
import { CONFIG } from "../config.mjs";
import { Media, Project, Post, Page, Review, Setting } from "../models.mjs";
import { slugify } from "./util.mjs";

const WIDTHS = [480, 960, 1600, 2400];   // responsive copies for srcset (the website picks the right one per screen)
// Longest-edge cap for the stored master. 2560 px is still razor sharp on 4K/retina screens, while a phone/DSLR
// original (6000+ px, several MB) would make every lightbox open slowly. Set MAX_IMAGE_PX=0 to keep originals.
const MAX_W = process.env.MAX_IMAGE_PX === "0" ? 0 : (+process.env.MAX_IMAGE_PX || 2560);
// WebP quality for photos: 85 is visually indistinguishable from the original at a fraction of the size.
const QUALITY = Math.min(100, +process.env.IMAGE_QUALITY || 85);
const OPT_MAX_BYTES = (+process.env.IMAGE_MAX_KB || 900) * 1024; // a master bigger than this is re-compressed

function folder() {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Every uploaded image is stored as WebP, without visible quality loss:
 *  - original resolution kept (set MAX_IMAGE_PX to cap it), colour profile kept, EXIF/GPS stripped
 *  - photos: high-quality WebP (IMAGE_QUALITY, default 92) with sharp chroma (smartSubsample)
 *  - PNG/GIF graphics with transparency or flat colours: lossless WebP
 *  - files that are already WebP and need no rotation/resizing are kept byte-for-byte
 * plus -w480/-w960/-w1600/-w2400 variants for srcset. Name: `<name>-<id>-<W>x<H>.webp`.
 */
export async function saveImage(buffer, originalName = "image", alt = "", source = "") {
  const sub = folder();
  const dir = path.join(CONFIG.uploadsDir, sub);
  await fs.mkdir(dir, { recursive: true });
  const base = slugify(path.parse(originalName).name) || "image";
  const id = crypto.randomBytes(3).toString("hex");
  const meta = await sharp(buffer, { failOn: "none" }).metadata();
  const rotated = (meta.orientation || 1) >= 5;
  let w = (rotated ? meta.height : meta.width) || 0, h = (rotated ? meta.width : meta.height) || 0;
  // cap the LONGEST edge (portrait photos too), keeping the aspect ratio
  if (MAX_W && Math.max(w, h) > MAX_W) { const k = MAX_W / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  const img = sharp(buffer, { failOn: "none", animated: meta.format === "gif" }).rotate().keepIccProfile();
  const graphic = (meta.format === "png" || meta.format === "gif") && (meta.hasAlpha || (meta.width || 0) * (meta.height || 0) < 1_000_000);
  const master = graphic ? { lossless: true, effort: 5 } : { quality: QUALITY, smartSubsample: true, effort: 5 };
  const stem = `${base}-${id}-${w}x${h}`;
  const out = path.join(dir, `${stem}.webp`);
  // an already-small WebP that needs no rotation/resize is kept byte-for-byte (no generation loss)
  const untouched = meta.format === "webp" && (meta.orientation || 1) === 1 && w === meta.width && buffer.length <= OPT_MAX_BYTES;
  if (untouched) await fs.writeFile(out, buffer);
  else await img.clone().resize({ width: w, withoutEnlargement: true }).webp(master).toFile(out);
  const variants = [];
  for (const vw of WIDTHS) {
    if (vw >= w) continue;
    const name = `${stem}-w${vw}.webp`;
    await img.clone().resize({ width: vw }).webp(graphic ? { lossless: true } : { quality: Math.min(QUALITY, 84), smartSubsample: true }).toFile(path.join(dir, name));
    variants.push({ w: vw, url: `/uploads/${sub}/${name}` });
  }
  variants.push({ w, url: `/uploads/${sub}/${stem}.webp` });
  const stat = await fs.stat(out);
  return Media.create({ type: "image", url: `/uploads/${sub}/${stem}.webp`, filename: `${stem}.webp`, mime: "image/webp", size: stat.size, width: w, height: h, variants, alt: alt || prettyAlt(base), source, folder: sub });
}
/** "jigar-tanvi-wedding-670" → "Jigar tanvi wedding" — a sensible default alt text for SEO until the admin writes one */
const prettyAlt = (slug) => { const t = slug.replace(/-?\d+(x\d+)?/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : ""; };

export async function saveFile(buffer, originalName, mime) {
  const sub = folder();
  const dir = path.join(CONFIG.uploadsDir, sub);
  await fs.mkdir(dir, { recursive: true });
  const ext = (path.extname(originalName) || ".bin").toLowerCase().replace(/[^.a-z0-9]/g, "");
  const name = `${slugify(path.parse(originalName).name) || "file"}-${crypto.randomBytes(3).toString("hex")}${ext}`;
  await fs.writeFile(path.join(dir, name), buffer);
  return Media.create({ type: mime.startsWith("video/") ? "video" : "file", url: `/uploads/${sub}/${name}`, filename: name, mime, size: buffer.length, folder: sub });
}

/** Blocks loopback / private / link-local / cloud-metadata addresses so an admin-supplied URL can't be used for SSRF. */
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 127 || a === 10 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 100 && b >= 64 && b <= 127;
  }
  const low = ip.toLowerCase();
  return low === "::1" || low.startsWith("fe80:") || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("::ffff:127.") || low.startsWith("::ffff:10.");
}
async function assertPublicHost(hostname) {
  if (/^(localhost|.*\.local)$/i.test(hostname)) throw new Error("That address points to a local machine, not a public image.");
  const records = await dns.lookup(hostname, { all: true }).catch(() => []);
  if (!records.length) throw new Error("Could not resolve that address.");
  if (records.some((r) => isPrivateIp(r.address))) throw new Error("That address points to a private network, not a public image.");
}

/** Download a remote image (e.g. the old WordPress uploads) into the media library. */
export async function importRemote(url, alt = "") {
  const existing = await Media.findOne({ source: url });
  if (existing) return existing;
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error("That isn't a valid link."); }
  // follow up to 4 redirects by hand (CDN image links usually redirect), re-checking every hop so a
  // redirect can't be used to reach a private/internal address (SSRF)
  let r, at = parsed;
  for (let hop = 0; ; hop++) {
    if (!/^https?:$/.test(at.protocol)) throw new Error("Only http:// or https:// links can be used.");
    await assertPublicHost(at.hostname);
    try { r = await fetch(at, { headers: { "User-Agent": "BusyBeeStudio-Importer/1.0", accept: "image/*" }, redirect: "manual", signal: AbortSignal.timeout(15_000) }); }
    catch (e) { throw new Error(`Could not reach that link (${e.cause?.code || e.name}).`); }
    if (r.status < 300 || r.status >= 400) break;
    const loc = r.headers.get("location");
    if (!loc || hop >= 4) throw new Error("That link redirects too many times — paste the final image URL.");
    at = new URL(loc, at);
  }
  if (!r.ok) throw new Error(`Download failed (${r.status}) for ${url}`);
  const ct = r.headers.get("content-type") || "";
  if (!ct.startsWith("image/")) throw new Error(`That link is not an image (it is ${ct.split(";")[0] || "unknown"}). Open the picture, right-click › Copy image address, and paste that.`);
  const len = +(r.headers.get("content-length") || 0);
  if (len && len > CONFIG.maxImageMb * 1024 * 1024) throw new Error(`Image is larger than ${CONFIG.maxImageMb} MB`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > CONFIG.maxImageMb * 1024 * 1024) throw new Error(`Image is larger than ${CONFIG.maxImageMb} MB`);
  return saveImage(buf, decodeURIComponent(url.split("/").pop().split("?")[0]), alt, url);
}

/**
 * Re-creates any -w480/-w960/-w1600 responsive copy that is missing on disk for an existing photo
 * (e.g. an import that was interrupted). Missing copies are the usual cause of blank tiles in grids,
 * since <img srcset> then points at a file that 404s.
 */
export async function repairVariants() {
  let fixed = 0;
  for (const m of await Media.find({ type: "image" }).lean()) {
    if (!m.filename || !m.folder || !m.width) continue;
    const dir = path.join(CONFIG.uploadsDir, m.folder);
    const stem = m.filename.replace(/\.webp$/, "");
    const masterPath = path.join(dir, m.filename);
    let masterBuf;
    try { masterBuf = await fs.readFile(masterPath); } catch { continue; } // master itself missing — can't rebuild from it
    const haveUrls = new Set((m.variants || []).map((v) => v.url));
    const variants = [...(m.variants || [])];
    let changed = false;
    for (const vw of WIDTHS) {
      if (vw >= m.width) continue;
      const name = `${stem}-w${vw}.webp`;
      const url = `/uploads/${m.folder}/${name}`;
      const exists = await fs.stat(path.join(dir, name)).then(() => true).catch(() => false);
      if (!exists) {
        await sharp(masterBuf, { failOn: "none" }).resize({ width: vw }).webp({ quality: 84, smartSubsample: true }).toFile(path.join(dir, name));
        fixed++; changed = true;
      }
      if (!haveUrls.has(url)) { variants.push({ w: vw, url }); changed = true; }
    }
    if (changed) await Media.updateOne({ _id: m._id }, { $set: { variants } });
  }
  return { fixed };
}

/**
 * Finds every string field across Projects, Posts, Pages, Reviews and Settings that is a remote URL
 * containing `host`, downloads each one once into the local media library, and rewrites every
 * reference to point at the local copy. `onProgress({ok, n, url, error?})` is called per image.
 */
export async function importAllRemote(host = "wp-content", onProgress = () => {}) {
  const models = { Project, Post, Page, Review };
  const found = new Set();
  // only links that look like image files — social/profile/map links in settings must never be "imported"
  const IMG = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?)(\?.*)?$/i;
  const collect = (v) => {
    if (typeof v === "string") { if (/^https?:\/\//.test(v) && v.includes(host || "wp-content") && IMG.test(v)) found.add(v); }
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object") Object.values(v).forEach(collect);
  };
  const allDocs = {};
  for (const [name, M] of Object.entries(models)) { allDocs[name] = await M.find({}).lean(); allDocs[name].forEach(collect); }
  const settingDoc = await Setting.findOne({ key: "site" }).lean();
  if (settingDoc) collect(settingDoc.data);

  const urls = [...found];
  const map = new Map(); const failedUrls = []; const failedReasons = {};
  let n = 0;
  for (const url of urls) {
    n++;
    try { const m = await importRemote(url); map.set(url, m.url); onProgress({ ok: true, n, url }); }
    catch (e) { failedUrls.push(url); failedReasons[url] = e.message; onProgress({ ok: false, n, url, error: e.message }); }
  }
  const documentsUpdated = await rewriteRefs(map);
  return { imported: map.size, found: urls.length, documentsUpdated, failed: failedUrls.length, failedUrls, failedReasons };
}

/** Replace every string equal to a key of `map` (old URL → new URL) across all content + settings. */
export async function rewriteRefs(map) {
  if (!map.size) return 0;
  const isOid = (v) => v && typeof v === "object" && v._bsontype === "ObjectId";
  const swap = (v) => (typeof v === "string" ? (map.get(v) ?? v) : Array.isArray(v) ? v.map(swap) : v && typeof v === "object" && !(v instanceof Date) && !isOid(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v);
  let n = 0;
  for (const M of [Project, Post, Page, Review]) {
    for (const d of await M.find({}).lean()) {
      const { _id, createdAt, updatedAt, __v, ...rest } = d;
      const next = swap(rest);
      if (JSON.stringify(next) !== JSON.stringify(rest)) { await M.updateOne({ _id }, { $set: next }); n++; }
    }
  }
  const s = await Setting.findOne({ key: "site" }).lean();
  if (s) { const data = swap(s.data); if (JSON.stringify(data) !== JSON.stringify(s.data)) { await Setting.updateOne({ key: "site" }, { $set: { data } }); n++; } }
  return n;
}

/**
 * Re-compresses stored photos that are over the limits (longest edge > MAX_IMAGE_PX, or file > IMAGE_MAX_KB,
 * or not WebP) into a fresh WebP + responsive copies, points every reference at the new file and removes the old
 * one. Small, already-optimised WebPs are left untouched (no generation loss). `dryRun` only reports.
 */
export async function optimizeAll({ dryRun = false, onProgress = () => {} } = {}) {
  const map = new Map(); let checked = 0, saved = 0, before = 0, after = 0; const failed = [];
  for (const m of await Media.find({ type: "image" }).lean()) {
    checked++;
    const file = path.join(CONFIG.uploadsDir, String(m.url || "").replace(/^\/uploads\//, ""));
    let buf; try { buf = await fs.readFile(file); } catch { continue; }
    const meta = await sharp(buf, { failOn: "none" }).metadata().catch(() => null);
    if (!meta) continue;
    const tooBig = MAX_W && Math.max(meta.width || 0, meta.height || 0) > MAX_W;
    if (!(tooBig || buf.length > OPT_MAX_BYTES || meta.format !== "webp")) continue;
    if (dryRun) { onProgress({ url: m.url, kb: Math.round(buf.length / 1024), w: meta.width, h: meta.height }); continue; }
    try {
      const nm = await saveImage(buf, m.filename?.replace(/-[0-9a-f]{6}-\d+x\d+\.webp$/, "") || "image", m.alt, m.source);
      map.set(m.url, nm.url); (m.variants || []).forEach((v) => map.set(v.url, nm.url));
      before += buf.length; after += nm.size; saved++;
      await removeMediaFiles(m); await Media.deleteOne({ _id: m._id });
      onProgress({ url: m.url, to: nm.url, kb: Math.round(buf.length / 1024), newKb: Math.round(nm.size / 1024) });
    } catch (e) { failed.push(`${m.url}: ${e.message}`); }
  }
  const documentsUpdated = dryRun ? 0 : await rewriteRefs(map);
  return { checked, optimized: saved, savedKb: Math.round((before - after) / 1024), documentsUpdated, failed };
}

export async function removeMediaFiles(m) {
  const files = new Set([m.url, ...(m.variants || []).map((v) => v.url)]);
  for (const u of files) {
    if (!u?.startsWith("/uploads/")) continue;
    const p = path.join(CONFIG.uploadsDir, u.replace(/^\/uploads\//, ""));
    if (!p.startsWith(CONFIG.uploadsDir)) continue;
    await fs.rm(p, { force: true });
  }
}
