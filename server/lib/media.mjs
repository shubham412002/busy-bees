import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { CONFIG } from "../config.mjs";
import { Media } from "../models.mjs";
import { slugify } from "./util.mjs";

const WIDTHS = [480, 960, 1600, 2400];   // responsive copies for srcset (the website picks the right one per screen)
const MAX_W = +process.env.MAX_IMAGE_PX || 0;      // 0 = keep the original resolution
const QUALITY = Math.min(100, +process.env.IMAGE_QUALITY || 92); // 90+ is visually identical to the original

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
  if (MAX_W && w > MAX_W) { h = Math.round(h * MAX_W / w); w = MAX_W; }
  const img = sharp(buffer, { failOn: "none", animated: meta.format === "gif" }).rotate().keepIccProfile();
  const graphic = (meta.format === "png" || meta.format === "gif") && (meta.hasAlpha || (meta.width || 0) * (meta.height || 0) < 1_000_000);
  const master = graphic ? { lossless: true, effort: 5 } : { quality: QUALITY, smartSubsample: true, effort: 5 };
  const stem = `${base}-${id}-${w}x${h}`;
  const out = path.join(dir, `${stem}.webp`);
  const untouched = meta.format === "webp" && (meta.orientation || 1) === 1 && w === meta.width;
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

/** Download a remote image (e.g. the old WordPress uploads) into the media library. */
export async function importRemote(url, alt = "") {
  const existing = await Media.findOne({ source: url });
  if (existing) return existing;
  const r = await fetch(url, { headers: { "User-Agent": "BusyBeeStudio-Importer/1.0" } });
  if (!r.ok) throw new Error(`Download failed (${r.status}) for ${url}`);
  const ct = r.headers.get("content-type") || "";
  if (!ct.startsWith("image/")) throw new Error(`Not an image: ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  return saveImage(buf, decodeURIComponent(url.split("/").pop().split("?")[0]), alt, url);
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
