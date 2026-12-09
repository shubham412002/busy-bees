/**
 * Copy the whole database (content, films, enquiries, admin users, settings) from the MONGODB_URI in .env
 * (normally your local MongoDB) to another MongoDB — e.g. a free MongoDB Atlas cluster for the live site.
 *
 *   npm run db:copy -- "mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/busybee"
 *   npm run db:copy -- "<target uri>" --replace     ← wipe the target's collections first
 *
 * The source is never changed. Without --replace it refuses to write into a database that already has data.
 */
import mongoose from "mongoose";
import { CONFIG } from "../config.mjs";

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith("--"));
const replace = args.includes("--replace");
const hide = (u) => u.replace(/\/\/([^:/@]+):([^@]+)@/, "//$1:****@");
const dbName = (u) => { try { return decodeURIComponent(new URL(u).pathname.replace(/^\//, "")); } catch { return ""; } };

if (!target) {
  console.error('Usage: npm run db:copy -- "mongodb+srv://user:pass@cluster.mongodb.net/busybee" [--replace]');
  process.exit(1);
}
if (target === CONFIG.mongoUri) { console.error("✗ Source and target are the same database."); process.exit(1); }

const { MongoClient } = mongoose.mongo;
const src = new MongoClient(CONFIG.mongoUri, { serverSelectionTimeoutMS: 8000 });
const dst = new MongoClient(target, { serverSelectionTimeoutMS: 15000 });

try {
  await src.connect();
  await dst.connect();
  const from = src.db();
  const toName = dbName(target) || from.databaseName;
  const to = dst.db(toName);
  if (!dbName(target)) console.log(`  (no database name in the target URI — using "${toName}". Put /${toName} in the live MONGODB_URI too.)`);
  console.log(`Copying ${hide(CONFIG.mongoUri)}  →  ${hide(target.replace(/\?.*$/, ""))} [${toName}]\n`);

  const cols = (await from.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  if (!replace) {
    for (const n of cols) {
      if (await to.collection(n).estimatedDocumentCount()) {
        console.error(`✗ The target already has data (collection "${n}"). Run again with --replace to overwrite it.`);
        process.exit(1);
      }
    }
  }

  for (const n of cols) {
    const docs = await from.collection(n).find({}).toArray();
    if (replace) await to.collection(n).deleteMany({});
    for (let i = 0; i < docs.length; i += 500) await to.collection(n).insertMany(docs.slice(i, i + 500), { ordered: false });
    console.log(`  ✓ ${n.padEnd(14)} ${docs.length}`);
  }
  console.log("\nDone. Indexes are created automatically when the server starts.");
} catch (e) {
  console.error(`✗ ${e.message}`);
  if (/auth/i.test(e.message)) console.error("  Check the Atlas database user + password in the URI (Atlas › Database Access).");
  if (/ENOTFOUND|timed out|Server selection/i.test(e.message)) console.error("  Is your IP allowed? Atlas › Network Access › add 0.0.0.0/0 (or your IP). Is local MongoDB running?");
  process.exitCode = 1;
} finally {
  await src.close().catch(() => {});
  await dst.close().catch(() => {});
}
