import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { CONFIG } from "../config.mjs";
import { Media } from "../models.mjs";
import { slugify } from "./util.mjs";

const WIDTHS = [480, 960, 1600];
const MAX_W = 2400;

function folder() {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Process an uploaded image: auto-rotate, cap at 2400px, save WebP master named
 * `<name>-<id>-<W>x<H>.webp` plus -w480/-w960/-w1600 variants for srcset.
 */
export async function saveImage(buffer, originalName = "image", alt = "", source = "") {
  const sub = folder();
  const dir = path.join(CONFIG.uploadsDir, sub);
  await fs.mkdir(dir, { recursive: true });
  const base = slugify(path.parse(originalName).name) || "image";
  const id = crypto.randomBytes(3).toString("hex");
  const img = sharp(buffer, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  let w = meta.width || 0, h = meta.height || 0;
  if (w > MAX_W) { h = Math.round(h * MAX_W / w); w = MAX_W; }
  const stem = `${base}-${id}-${w}x${h}`;
  await img.clone().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, `${stem}.webp`));
  const variants = [];
  for (const vw of WIDTHS) {
    if (vw >= w) continue;
    const name = `${stem}-w${vw}.webp`;
    await img.clone().resize({ width: vw }).webp({ quality: 76 }).toFile(path.join(dir, name));
    variants.push({ w: vw, url: `/uploads/${sub}/${name}` });
  }
  variants.push({ w, url: `/uploads/${sub}/${stem}.webp` });
  const stat = await fs.stat(path.join(dir, `${stem}.webp`));
  return Media.create({ type: "image", url: `/uploads/${sub}/${stem}.webp`, filename: `${stem}.webp`, mime: "image/webp", size: stat.size, width: w, height: h, variants, alt, source, folder: sub });
}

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
