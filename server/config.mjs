import "dotenv/config";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
// a malformed numeric env value (e.g. MAX_IMAGE_MB=abc) must fall back to the default, not become NaN —
// a NaN limit makes every size comparison silently false, which turns size limits off instead of erroring loudly
const num = (k, d) => { const n = +env(k, d); return Number.isFinite(n) ? n : d; };

export const CONFIG = {
  port: num("PORT", 4000),
  host: env("HOST", "0.0.0.0"),
  mongoUri: env("MONGODB_URI", "mongodb://127.0.0.1:27017/busybee"),
  jwtSecret: jwtSecret(),
  jwtExpires: env("JWT_EXPIRES", "7d"),
  siteUrl: env("SITE_URL", "https://busybeestudio.in").replace(/\/$/, ""),
  uploadsDir: path.resolve(ROOT, env("UPLOADS_DIR", "uploads")),
  maxImageMb: num("MAX_IMAGE_MB", 25),
  maxVideoMb: num("MAX_VIDEO_MB", 300),
  adminEmail: env("ADMIN_EMAIL", "admin@busybeestudio.in"),
  adminPassword: env("ADMIN_PASSWORD", ""),
  smtp: {
    host: env("SMTP_HOST", ""), port: num("SMTP_PORT", 587), secure: env("SMTP_SECURE", "false") === "true",
    user: env("SMTP_USER", ""), pass: env("SMTP_PASS", ""), from: env("SMTP_FROM", "")
  },
  whatsapp: {
    token: env("WHATSAPP_TOKEN", ""), phoneId: env("WHATSAPP_PHONE_ID", ""),
    template: env("WHATSAPP_TEMPLATE", "lead_thank_you"), lang: env("WHATSAPP_TEMPLATE_LANG", "en")
  },
  youtube: {
    channel: env("YOUTUBE_CHANNEL", "UCY6fARSP-m-AYPYx6X7bz2g"), // @busybee.studio — handle, URL or UC… ID
    apiKey: env("YOUTUBE_API_KEY", ""),                          // optional: imports the whole channel, not just the latest 15
    autoSyncHours: num("YOUTUBE_SYNC_HOURS", 6),                  // 0 = off
    includeShorts: env("YOUTUBE_INCLUDE_SHORTS", "false") === "true"
  },
  webDist: path.resolve(ROOT, "client/dist/web"),
  adminDist: path.resolve(ROOT, "client/dist/admin/browser"),
  // "true" / "false" / a hop count / an address list — behind Render, Railway, Nginx etc. set TRUST_PROXY=true
  trustProxy: proxySetting(env("TRUST_PROXY", "loopback")),
  // NOINDEX=true on a preview/demo copy: search engines are told not to index it (the real domain stays the only one on Google)
  noIndex: env("NOINDEX", "false") === "true",
  isProd: env("NODE_ENV", "development") === "production"
};

function proxySetting(v) {
  if (v === "true") return true;
  if (v === "false") return false;
  return /^\d+$/.test(v) ? +v : v;
}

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
