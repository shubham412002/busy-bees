/**
 * Download every remote image the site still loads from the old WordPress site
 * (busybeestudio.in/wp-content/...) into ./uploads as WebP, and point the database at the local copies.
 *
 *   npm run import-images
 *
 * Safe to run more than once. Images that can't be downloaded are listed at the end —
 * upload a replacement for those in Admin › Media library.
 */
import mongoose from "mongoose";
import { CONFIG } from "../config.mjs";
import { importAllRemote, repairVariants } from "../lib/media.mjs";
import { bustCache } from "../routes/public.mjs";
import { Project, Post } from "../models.mjs";

const removeMissing = process.argv.includes("--remove-missing");
process.argv = process.argv.filter((a) => a !== "--remove-missing");

await mongoose.connect(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
console.log(`\n  Importing remote images into ${CONFIG.uploadsDir} …\n`);
const r = await importAllRemote(process.argv[2] || "wp-content",(p) => console.log(`  ${p.ok ? "✓" : "✗"} ${p.n}. ${p.url.split("/").pop()}${p.ok ? "" : "  — " + p.error}`));
bustCache();
console.log(`\n  Done: ${r.imported} of ${r.found} images saved locally, ${r.documentsUpdated} database documents updated.`);
if (r.failed) {
  console.log(`\n  ${r.failed} image(s) could not be downloaded (they are probably deleted from the old site):`);
  for (const u of r.failedUrls) console.log("   - " + u);
  const gone = r.failedUrls.filter((u) => /\((404|410)\)/.test(r.failedReasons?.[u] || ""));
  if (removeMissing && gone.length) {
    const a = await Project.updateMany({}, { $pull: { images: { url: { $in: gone } } } });
    const b = await Post.updateMany({}, { $pull: { gallery: { url: { $in: gone } } } });
    await Project.updateMany({ cover: { $in: gone } }, { $set: { cover: "" } });
    console.log(`\n  Removed ${gone.length} deleted photo(s) from ${a.modifiedCount} galleries and ${b.modifiedCount} blog posts.`);
  } else {
    console.log("\n  On gallery pages these are now simply left out. To remove them from the database too, run:");
    console.log("     npm run import-images -- --remove-missing");
    console.log("  Or upload a replacement in Admin › Media library and pick it in the gallery / page that used it.\n");
  }
}
const rv = await repairVariants();
if (rv.fixed) console.log(`  Re-created ${rv.fixed} missing small copies of photos (these caused blank tiles in photo grids).`);
console.log("  Restart the website (Ctrl+C, then npm start) so it picks up the change.\n");
await mongoose.disconnect();
