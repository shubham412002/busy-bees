/* Web-push notifications for the installable admin app (PWA).
   VAPID keys are generated once and kept in MongoDB, so nothing needs to go in .env.
   (Set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY to pin your own keys.) */
import * as wp from "web-push";
const webpush = wp.default || wp;
import { Meta, PushSub } from "../models.mjs";
import { CONFIG } from "../config.mjs";

let ready = null;
function vapid() {
  return (ready ??= (async () => {
    let keys = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
      ? { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY } : null;
    if (!keys) {
      const doc = await Meta.findOne({ key: "vapid" }).lean();
      keys = doc?.value;
      if (!keys?.publicKey) { keys = webpush.generateVAPIDKeys(); await Meta.updateOne({ key: "vapid" }, { value: keys }, { upsert: true }); }
    }
    const contact = (process.env.VAPID_SUBJECT || "").trim() || (CONFIG.siteUrl?.startsWith("https://") ? CONFIG.siteUrl : "mailto:admin@localhost");
    webpush.setVapidDetails(contact, keys.publicKey, keys.privateKey);
    return keys;
  })().catch((e) => { ready = null; throw e; }));
}

export const publicKey = async () => (await vapid()).publicKey;

export async function subscribe(sub, user, ua = "") {
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Error("Invalid subscription");
  await PushSub.updateOne({ endpoint: sub.endpoint }, { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) }, user, ua: String(ua).slice(0, 200) }, { upsert: true });
}
export const unsubscribe = (endpoint) => PushSub.deleteOne({ endpoint: String(endpoint || "") });

/** send to every subscribed device; dead subscriptions (404/410) are removed. Returns {sent, failed}. */
export async function pushAll(payload, filter = {}) {
  const subs = await PushSub.find(filter).lean();
  if (!subs.length) return { sent: 0, failed: 0 };
  await vapid();
  const body = JSON.stringify(payload);
  let sent = 0, failed = 0;
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, { TTL: 86400, urgency: "high" }); sent++; }
    catch (e) { failed++; if (e.statusCode === 404 || e.statusCode === 410) await PushSub.deleteOne({ _id: s._id }); else console.warn("  push failed:", e.statusCode || "", e.body || e.message); }
  }));
  return { sent, failed };
}

export function pushLead(enq) {
  const what = [enq.eventType, enq.date].filter(Boolean).join(" · ");
  return pushAll({
    title: `New lead: ${[enq.name, enq.lastName].filter(Boolean).join(" ")}`,
    body: [what, enq.phone].filter(Boolean).join("\n") || "Open the admin to reply",
    url: `/admin/enquiries?id=${enq._id}`, tag: `lead-${enq._id}`
  }).catch((e) => { console.warn("  push failed:", e.message); return { sent: 0, failed: 0 }; });
}
