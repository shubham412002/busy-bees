import "dotenv/config";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);

export const CONFIG = {
  port: +env("PORT", 4000),
  host: env("HOST", "0.0.0.0"),
  mongoUri: env("MONGODB_URI", "mongodb://127.0.0.1:27017/busybee"),
  jwtSecret: jwtSecret(),
  jwtExpires: env("JWT_EXPIRES", "7d"),
  siteUrl: env("SITE_URL", "https://busybeestudio.in").replace(/\/$/, ""),
  uploadsDir: path.resolve(ROOT, env("UPLOADS_DIR", "uploads")),
  maxImageMb: +env("MAX_IMAGE_MB", 25),
  maxVideoMb: +env("MAX_VIDEO_MB", 300),
  adminEmail: env("ADMIN_EMAIL", "admin@busybeestudio.in"),
  adminPassword: env("ADMIN_PASSWORD", ""),
  smtp: {
    host: env("SMTP_HOST", ""), port: +env("SMTP_PORT", 587), secure: env("SMTP_SECURE", "false") === "true",
    user: env("SMTP_USER", ""), pass: env("SMTP_PASS", ""), from: env("SMTP_FROM", "")
  },
  youtube: {
    channel: env("YOUTUBE_CHANNEL", "UCY6fARSP-m-AYPYx6X7bz2g"), // @busybee.studio — handle, URL or UC… ID
    apiKey: env("YOUTUBE_API_KEY", ""),                          // optional: imports the whole channel, not just the latest 15
    autoSyncHours: +env("YOUTUBE_SYNC_HOURS", 6),                 // 0 = off
    includeShorts: env("YOUTUBE_INCLUDE_SHORTS", "false") === "true"
  },
  webDist: path.resolve(ROOT, "client/dist/web"),
  adminDist: path.resolve(ROOT, "client/dist/admin/browser"),
  trustProxy: env("TRUST_PROXY", "loopback"),
  isProd: env("NODE_ENV", "development") === "production"
};

/** Use JWT_SECRET from .env; otherwise create a random one once and keep it in .jwt-secret */
function jwtSecret() {
  const v = process.env.JWT_SECRET;
  if (v && v.length >= 24 && !/replace-with|change-me/.test(v)) return v;
  const file = path.join(ROOT, ".jwt-secret");
  try { return fs.readFileSync(file, "utf8").trim(); } catch { /* create below */ }
  const s = crypto.randomBytes(48).toString("base64url");
  try { fs.writeFileSync(file, s, { mode: 0o600 }); } catch { /* read-only fs: session-only secret */ }
  return s;
}
