/**
 * Re-compress stored photos that are too large into optimised WebP (and fix every reference to them).
 *
 *   npm run optimize-images            do it
 *   npm run optimize-images -- --dry   only list what would change
 *
 * Limits come from .env: MAX_IMAGE_PX (longest edge, default 2560), IMAGE_QUALITY (default 85),
 * IMAGE_MAX_KB (masters above this are re-compressed, default 900). New uploads already follow these.
 * Safe to run more than once: already-optimised WebPs are never re-encoded.
 */
import mongoose from "mongoose";
import { CONFIG } from "../config.mjs";
import { optimizeAll, repairVariants } from "../lib/media.mjs";
import { bustCache } from "../routes/public.mjs";

const dryRun = process.argv.includes("--dry");
await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
console.log(`\n  ${dryRun ? "Checking" : "Optimising"} photos in ${CONFIG.uploadsDir} …\n`);
const r = await optimizeAll({ dryRun, onProgress: (p) => console.log(p.to ? `  ✓ ${p.url.split("/").pop()}  ${p.kb} KB → ${p.newKb} KB` : `  • ${p.url.split("/").pop()}  ${p.kb} KB, ${p.w}×${p.h}px`) });
const rv = dryRun ? { fixed: 0 } : await repairVariants();
bustCache();
console.log(`\n  ${r.checked} photos checked — ${dryRun ? "see the list above" : `${r.optimized} re-compressed (saved ${r.savedKb} KB), ${r.documentsUpdated} pages/settings updated`}.`);
if (rv.fixed) console.log(`  Re-created ${rv.fixed} missing responsive copies.`);
if (!r.optimized && !dryRun) console.log("  Everything is already optimised WebP.");
r.failed.forEach((f) => console.log("  ✗ " + f));
console.log("");
await mongoose.disconnect();
