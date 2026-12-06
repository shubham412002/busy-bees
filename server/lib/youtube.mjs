/**
 * YouTube helpers for the Films section.
 *
 *  - checkVideo(id)     → is this video still public AND allowed to play on other websites?
 *                         Uses YouTube's public oEmbed endpoint (no API key needed).
 *  - fetchChannelVideos() → latest uploads of the studio channel.
 *                         With YOUTUBE_API_KEY: every upload (paged). Without: the channel RSS feed (latest 15).
 *  - syncChannel()      → add new channel uploads to the films collection, then re-check every film.
 *  - checkAllFilms()    → re-check every film and hide the ones that would show "Video unavailable".
 */
import { CONFIG } from "../config.mjs";
import { Film } from "../models.mjs";

const UA = "Mozilla/5.0 (BusyBeeStudio site; +https://busybeestudio.in)";
const HIDDEN = ["unavailable", "no-embed"];
export const LIVE_FILM = { published: true, status: { $nin: HIDDEN } }; // what the public website shows

async function get(url, { timeout = 12_000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try { return await fetch(url, { headers: { "user-agent": UA, "accept-language": "en" }, signal: ctl.signal, redirect: "follow" }); }
  finally { clearTimeout(t); }
}

/* ---------------- video status ---------------- */
/** Returns "ok" | "no-embed" (owner disabled embedding / private) | "unavailable" (deleted, wrong ID) | "unknown" (network problem) */
export async function checkVideo(id) { return (await checkVideoDetail(id)).status; }

/** { status, reason } — the reason is shown in Admin › Films. With YOUTUBE_API_KEY the exact cause
 *  (private / embedding off / deleted) comes from the Data API; otherwise from the oEmbed status code. */
export async function checkVideoDetail(id) {
  const key = CONFIG.youtube.apiKey;
  if (key) {
    try {
      const r = await get(`https://www.googleapis.com/youtube/v3/videos?part=status&id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`);
      if (r.ok) {
        const v = (await r.json()).items?.[0];
        if (!v) return { status: "unavailable", reason: "YouTube: video deleted or the ID is wrong" };
        if (v.status.privacyStatus === "private") return { status: "no-embed", reason: "YouTube: video is Private" };
        if (v.status.embeddable === false) return { status: "no-embed", reason: "YouTube: “Allow embedding” is switched off" };
        if (v.status.uploadStatus && !["processed", "uploaded"].includes(v.status.uploadStatus)) return { status: "unavailable", reason: `YouTube: upload ${v.status.uploadStatus}` };
        return { status: "ok", reason: "" };
      }
    } catch { /* fall back to oEmbed */ }
  }
  try {
    const r = await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`);
    if (r.ok) return { status: "ok", reason: "" };
    if (r.status === 401 || r.status === 403) return { status: "no-embed", reason: `YouTube oEmbed ${r.status}: embedding is switched off or the video is private` };
    if (r.status === 404) return { status: "unavailable", reason: "YouTube oEmbed 404: video deleted or the ID is wrong" };
    if (r.status === 400) return { status: "unavailable", reason: "YouTube oEmbed 400: not a valid video ID" };
    return { status: "unknown", reason: `YouTube answered ${r.status} — will retry` };
  } catch (e) { return { status: "unknown", reason: `Network problem: ${e.message}` }; }
}

async function pool(items, size, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

export async function checkAllFilms() {
  const films = await Film.find({}).select("youtubeId title category").lean();
  const now = new Date();
  const results = await pool(films, 6, async (f) => ({ f, ...(await checkVideoDetail(f.youtubeId)) }));
  // If most videos suddenly "fail" in one run, YouTube is blocking/rate-limiting this server — not every
  // film being deleted. Don't hide anything in bulk on such a run; just report it.
  const failing = results.filter((x) => x.status === "no-embed" || x.status === "unavailable").length;
  const suspicious = films.length >= 6 && failing / films.length > 0.6;
  if (suspicious) console.warn(`  YouTube check: ${failing}/${films.length} videos reported unplayable at once — looks like YouTube is blocking this server; nothing was hidden.`);
  const bad = [];
  for (const { f, status, reason } of results) {
    if (status === "unknown") continue; // don't hide anything because the internet blipped
    if (suspicious && status !== "ok") continue;
    await Film.updateOne({ _id: f._id }, { $set: { status, statusReason: reason || "", checkedAt: now } });
    if (status !== "ok") bad.push({ id: f.youtubeId, title: f.title, category: f.category, status, reason });
  }
  const unknown = results.filter((x) => x.status === "unknown").length;
  return { checked: films.length - unknown, unknown, ok: results.filter((x) => x.status === "ok").length, hidden: bad.length, bad, ...(suspicious ? { skipped: failing, warning: "YouTube reported most videos as unplayable at once, so nothing was hidden. Try again later." } : {}) };
}

/* ---------------- channel ---------------- */
let channelIdCache = "";
/** YOUTUBE_CHANNEL can be a channel ID (UC…), a handle (@busybee.studio) or a channel URL. */
export async function resolveChannelId(value = CONFIG.youtube.channel) {
  const v = String(value || "").trim();
  const direct = v.match(/(UC[\w-]{22})/);
  if (direct) return direct[1];
  if (channelIdCache) return channelIdCache;
  const handle = (v.match(/@[\w.\-]+/) || [])[0];
  if (!handle) throw new Error("Set YOUTUBE_CHANNEL to the channel handle (e.g. @busybee.studio) or ID (UC…).");
  const r = await get(`https://www.youtube.com/${handle}`);
  const html = await r.text();
  const m = html.match(/"(?:externalId|channelId)":"(UC[\w-]{22})"/) || html.match(/channel_id=(UC[\w-]{22})/) || html.match(/\/channel\/(UC[\w-]{22})/);
  if (!m) throw new Error(`Could not find the YouTube channel for ${handle}.`);
  return (channelIdCache = m[1]);
}

const decode = (s = "") => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

async function viaRss(channelId) {
  const r = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  if (!r.ok) throw new Error(`YouTube feed returned ${r.status}.`);
  const xml = await r.text();
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1],
    title: decode((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").trim(),
    publishedAt: (e.match(/<published>([^<]+)<\/published>/) || [])[1],
    isShort: /<link[^>]+href="https:\/\/www\.youtube\.com\/shorts\//.test(e)
  })).filter((v) => v.id);
}

async function viaApi(channelId, key, max = 500) {
  const uploads = "UU" + channelId.slice(2);
  const items = []; let page = "";
  do {
    const r = await get(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${uploads}&key=${encodeURIComponent(key)}${page ? "&pageToken=" + page : ""}`);
    const j = await r.json();
    if (!r.ok) throw new Error(`YouTube API: ${j?.error?.message || r.status}`);
    for (const it of j.items || []) items.push({ id: it.contentDetails.videoId, title: it.snippet.title, publishedAt: it.contentDetails.videoPublishedAt || it.snippet.publishedAt });
    page = j.nextPageToken || "";
  } while (page && items.length < max);
  // drop private / non-embeddable ones and flag Shorts (≤ 3 min, vertical isn't exposed — use duration)
  const out = [];
  for (let i = 0; i < items.length; i += 50) {
    const ids = items.slice(i, i + 50).map((x) => x.id).join(",");
    const r = await get(`https://www.googleapis.com/youtube/v3/videos?part=status,contentDetails&id=${ids}&key=${encodeURIComponent(key)}`);
    const j = await r.json();
    const map = new Map((j.items || []).map((v) => [v.id, v]));
    for (const it of items.slice(i, i + 50)) {
      const v = map.get(it.id);
      if (!v || v.status.privacyStatus === "private" || v.status.embeddable === false || v.status.uploadStatus !== "processed") continue;
      const secs = isoSecs(v.contentDetails.duration);
      out.push({ ...it, isShort: secs > 0 && secs <= 180 && /#shorts?\b/i.test(it.title) });
    }
  }
  return out;
}
const isoSecs = (d = "") => { const m = d.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };

export async function fetchChannelVideos() {
  const channelId = await resolveChannelId();
  const key = CONFIG.youtube.apiKey;
  const videos = key ? await viaApi(channelId, key) : await viaRss(channelId);
  return { channelId, source: key ? "api" : "rss", videos };
}

/* ---------------- guessing category / title from the YouTube title ---------------- */
export function classify(rawTitle = "") {
  const t = rawTitle.toLowerCase();
  let category = "miscellaneous-films", type = "Film";
  if (/pre[\s-]?wedding|prewed|pre wed/.test(t)) { category = "pre-wedding-films"; type = /teaser|trailer/.test(t) ? "Pre-wedding teaser" : "Pre-wedding film"; }
  else if (/teaser|trailer|promo/.test(t)) { category = "wedding-teasers"; type = /trailer/.test(t) ? "Trailer" : "Teaser"; }
  else if (/highlight/.test(t)) { category = "highlights"; type = /engagement|ring/.test(t) ? "Engagement highlight" : "Highlight"; }
  else if (/documentary/.test(t)) type = "Documentary";
  else if (/baby\s*shower|godh\s*bharai/.test(t)) type = "Baby shower";
  else if (/birthday/.test(t)) type = "Birthday party";
  else if (/reel|#shorts?/.test(t)) type = "Reel";
  else if (/wedding/.test(t)) type = "Wedding film";
  // "Yesha & Sutej | Wedding Highlight | Busy Bee Studio" → "Yesha & Sutej"
  const parts = rawTitle.split(/\s[|•–—-]\s|\s*\|\s*/).map((s) => s.trim()).filter(Boolean)
    .filter((s) => !/busy\s*bee/i.test(s) && !/^#/.test(s));
  const named = parts.find((s) => /&| x | and /i.test(s)) || parts[0] || rawTitle;
  let title = named.replace(/#\w+/g, "").replace(/\s{2,}/g, " ").trim();
  const short = title.replace(/[\s,:-]+(?:the\s+)?(?:wedding|pre[\s-]?wedding|engagement|highlights?|teaser|trailer|film|documentary|baby\s*shower|birthday|reel|cinematic|official|\d{4})\b.*$/i, "").trim();
  if (short.length >= 3) title = short;
  title = title.slice(0, 120) || rawTitle.slice(0, 120);
  return { category, type, title };
}

/* ---------------- sync ---------------- */
let running = null, last = null;
export const lastSync = () => last;
export function syncChannel(opts) {
  return (running ??= doSync(opts)
    .then((r) => { last = { ok: true, at: r.at, source: r.source, found: r.found, added: r.added.length, hidden: r.check?.hidden ?? 0 }; return r; })
    .catch((e) => { last = { ok: false, at: new Date(), error: e.message }; throw e; })
    .finally(() => { running = null; }));
}

async function doSync({ includeShorts = CONFIG.youtube.includeShorts, check = true } = {}) {
  const { channelId, source, videos } = await fetchChannelVideos();
  const existing = new Set((await Film.find({}).select("youtubeId").lean()).map((f) => f.youtubeId));
  const added = [];
  // oldest first so the newest ends up at the very top of its page
  for (const v of [...videos].reverse()) {
    if (existing.has(v.id) || (v.isShort && !includeShorts)) continue;
    const status = await checkVideo(v.id);
    if (HIDDEN.includes(status)) continue; // never add a video that can't play here
    const g = classify(v.title);
    const top = await Film.findOne({ category: g.category }).sort({ order: 1 }).select("order").lean();
    await Film.create({ ...g, youtubeId: v.id, ytTitle: v.title, publishedAt: v.publishedAt ? new Date(v.publishedAt) : undefined,
      order: (top?.order ?? 0) - 1, pinned: false, featured: false, published: true, source: "youtube", status, checkedAt: new Date() });
    existing.add(v.id);
    added.push({ id: v.id, title: g.title, category: g.category, type: g.type });
  }
  const check_ = check ? await checkAllFilms() : null;
  return { channelId, source, found: videos.length, added, check: check_, at: new Date() };
}

/* ---------------- background schedule ---------------- */
export function startAutoSync(log = console) {
  const hours = CONFIG.youtube.autoSyncHours;
  if (!hours) return;
  const run = async () => {
    try {
      const r = await syncChannel();
      if (r.added.length || r.check?.hidden) log.log(`  YouTube sync: +${r.added.length} new film(s), ${r.check?.hidden ?? 0} hidden as unavailable.`);
    } catch (e) { log.warn("  YouTube sync skipped:", e.message); }
  };
  setTimeout(run, 15_000).unref?.();
  setInterval(run, hours * 3600_000).unref?.();
}
