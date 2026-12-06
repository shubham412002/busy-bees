/**
 * Makes a transparent copy of the site logo when it was exported on a solid box (e.g. white text on a
 * dark rectangle), and sets it as "Logo version for dark backgrounds" (Admin › Settings). The header
 * and footer then show only the mark, not a box.
 *
 *   npm run logo:transparent            uses Settings › Website logo
 *   npm run logo:transparent -- <url>   uses another /uploads/… image
 *
 * The backing colour is read from the corners; pixels close to it become transparent, edges are
 * anti-aliased (colour is un-mixed from the background so there's no dark fringe).
 */
import path from "node:path";
import fs from "node:fs/promises";
import sharp from "sharp";
import mongoose from "mongoose";
import { CONFIG } from "../config.mjs";
import { Setting } from "../models.mjs";
import { saveImage } from "../lib/media.mjs";
import { bustCache } from "../routes/public.mjs";

await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
const doc = await Setting.findOne({ key: "site" }).lean();
const src = process.argv[2] || doc?.data?.logoUrl;
if (!src?.startsWith("/uploads/")) { console.error("  No local logo found (Settings › Website logo must be an uploaded image)."); process.exit(1); }

const file = path.join(CONFIG.uploadsDir, src.replace(/^\/uploads\//, ""));
const { data, info } = await sharp(await fs.readFile(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const at = (x, y) => (y * W + x) * C;
const corners = [at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)];
if (corners.some((i) => data[i + 3] < 250)) { console.log("  The logo already has a transparent background — nothing to do."); process.exit(0); }
const bg = [0, 1, 2].map((c) => Math.round(corners.reduce((a, i) => a + data[i + c], 0) / 4));
const spread = Math.max(...corners.map((i) => Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2])));
if (spread > 18) { console.log("  The logo corners are not one solid colour — can't safely remove the background."); process.exit(0); }

const LO = 12, HI = 70; // colour distance: ≤LO fully transparent, ≥HI fully opaque
for (let i = 0; i < data.length; i += C) {
  const d = Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]);
  const a = Math.max(0, Math.min(1, (d - LO) / (HI - LO)));
  if (a < 1) for (let c = 0; c < 3; c++) data[i + c] = a > 0 ? Math.max(0, Math.min(255, Math.round((data[i + c] - bg[c] * (1 - a)) / a))) : 0;
  data[i + 3] = Math.round(a * 255);
}
const png = await sharp(data, { raw: { width: W, height: H, channels: C } }).trim({ threshold: 1 }).png().toBuffer();
const m = await saveImage(png, path.parse(file).name.replace(/-[0-9a-f]{6}-\d+x\d+$/, "") + "-transparent.png", "Busy Bee Studio logo");
await Setting.updateOne({ key: "site" }, { $set: { "data.logoDarkUrl": m.url } });
bustCache();
console.log(`  ✓ Background rgb(${bg.join(",")}) removed → ${m.url}\n    Set as Settings › "Logo version for dark backgrounds". Restart the site (or wait a minute) to see it.`);
await mongoose.disconnect();
