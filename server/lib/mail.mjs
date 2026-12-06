import nodemailer from "nodemailer";
import { CONFIG } from "../config.mjs";
import { esc } from "./util.mjs";

let transport = null;
if (CONFIG.smtp.host) {
  transport = nodemailer.createTransport({ host: CONFIG.smtp.host, port: CONFIG.smtp.port, secure: CONFIG.smtp.secure, auth: CONFIG.smtp.user ? { user: CONFIG.smtp.user, pass: CONFIG.smtp.pass } : undefined,
    connectionTimeout: 15_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  // tell the operator at startup whether email will actually work (wrong app password, port/secure mismatch…)
  transport.verify().then(() => console.log(`  ✓ SMTP ready (${CONFIG.smtp.host}:${CONFIG.smtp.port}) — enquiry emails and auto-replies will be sent`))
    .catch((e) => console.error(`  ✗ SMTP check failed (${CONFIG.smtp.host}:${CONFIG.smtp.port}): ${e.message}\n    Enquiries are still saved; fix SMTP_* in .env to send emails.`));
} else console.log("  SMTP not configured (SMTP_HOST empty) — enquiries are saved, but no emails are sent.");

const rowsOf = (enq) => [["Name", `${enq.name || ""} ${enq.lastName || ""}`.trim()], ["Phone", enq.phone], ["Email", enq.email], ["Event", enq.eventType], ["Date", [enq.date, enq.endDate].filter(Boolean).join(" → ")], ["Location / venue", enq.location], ["Guests", enq.guests], ["Details", enq.story], ["Page", enq.page]].filter(([, v]) => v);

/** Everyone who should hear about a new lead: Admin › Settings › Lead alerts, plus the older "Send new enquiries to" email. */
export function alertRecipients(settings = {}) {
  const list = (settings.leadAlerts || []).filter((r) => r && r.active !== "no");
  const emails = new Set([...String(settings.notifyEmail || "").split(","), ...list.map((r) => r.email)].map((e) => String(e || "").trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)));
  const whatsapp = list.filter((r) => r.whatsapp && r.callmebotKey).map((r) => ({ name: r.name, phone: String(r.whatsapp).replace(/[^\d]/g, ""), key: String(r.callmebotKey).trim() }));
  return { emails: [...emails], whatsapp, webhook: String(settings.leadWebhook || "").trim() };
}

/**
 * Tell the studio about a new enquiry, on every channel that is set up. Never throws.
 *  - email to every address (needs SMTP_* in .env)
 *  - WhatsApp to every number that has a CallMeBot key (free: https://www.callmebot.com/blog/free-api-whatsapp-messages/)
 *  - POST the lead as JSON to a webhook (Zapier / Make / Pabbly / your WhatsApp Business tool)
 * Returns a list like ["email:a@b.com", "whatsapp:9198…", "webhook"] of what was sent.
 */
export async function notifyEnquiry(enq, settings, { test = false } = {}) {
  const { emails, whatsapp, webhook } = alertRecipients(settings);
  const rows = rowsOf(enq), sent = [], failed = [];
  const subject = `${test ? "[TEST] " : ""}New enquiry: ${enq.eventType || "Photography"} — ${enq.name || "website visitor"}`;
  if (transport && emails.length) {
    try {
      await transport.sendMail({
        from: CONFIG.smtp.from || CONFIG.smtp.user, to: emails.join(", "), replyTo: enq.email || undefined, subject,
        text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
        html: `<h2 style="font-family:Georgia,serif">New website enquiry</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td style="color:#777">${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table><p><a href="${CONFIG.siteUrl}/admin/enquiries">Open in admin</a></p>`
      });
      sent.push(...emails.map((e) => "email:" + e));
    } catch (e) { failed.push("email: " + e.message); console.warn("Enquiry email failed:", e.message); }
  } else if (emails.length) failed.push("email: SMTP is not set up in .env");
  const text = `${test ? "[TEST] " : ""}🐝 New lead — ${enq.eventType || "Enquiry"}\n` + rows.filter(([k]) => k !== "Page").map(([k, v]) => `${k}: ${v}`).join("\n");
  await Promise.all(whatsapp.map(async (w) => {
    try {
      const r = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${w.phone}&apikey=${encodeURIComponent(w.key)}&text=${encodeURIComponent(text.slice(0, 1500))}`, { signal: AbortSignal.timeout(15_000) });
      const body = await r.text();
      if (r.ok && !/error|invalid|not/i.test(body.slice(0, 300))) sent.push("whatsapp:" + w.phone); else failed.push(`whatsapp ${w.phone}: ${body.replace(/<[^>]+>/g, " ").trim().slice(0, 120) || r.status}`);
    } catch (e) { failed.push(`whatsapp ${w.phone}: ${e.message}`); }
  }));
  if (/^https:\/\//.test(webhook)) {
    try {
      const r = await fetch(webhook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ test, id: String(enq._id || ""), createdAt: enq.createdAt, ...Object.fromEntries(rows.map(([k, v]) => [k.toLowerCase().split(" ")[0], v])), phone: enq.phone, message: text }), signal: AbortSignal.timeout(15_000) });
      r.ok ? sent.push("webhook") : failed.push("webhook: HTTP " + r.status);
    } catch (e) { failed.push("webhook: " + e.message); }
  }
  if (failed.length) console.warn("  Lead alert problems:", failed.join(" | "));
  return { sent, failed };
}

/* ---------------- automatic thank-you to the person who enquired ---------------- */
const DEFAULT_SUBJECT = "Thank you for contacting Busy Bee Studio, {name}!";
const DEFAULT_BODY = "Hi {name},\n\nThank you for reaching out to Busy Bee Studio about your {service}. We've received your details and our team will get back to you within 24 hours.\n\nIf it's urgent, call or WhatsApp us on {phone}.\n\nWarm regards,\nTeam Busy Bee Studio";
const fillT = (t, enq, settings) => String(t || "").replace(/\{name\}/g, String(enq.name || "there").trim().split(/\s+/)[0]).replace(/\{service\}/g, (enq.eventType || enq.service || "event").toLowerCase()).replace(/\{phone\}/g, settings.phone || "");
const waNumber = (p = "") => { const d = String(p).replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };

/**
 * Sends the visitor a thank-you (email and/or WhatsApp) using the texts in Admin › Settings › Thank-you & auto-reply.
 * Anything that can't be sent (no SMTP, no email given, no WhatsApp keys) is skipped and the message is printed
 * in the terminal instead, so you can see exactly what would have gone out. Returns e.g. ["email:sent", "whatsapp:skipped (…)"].
 */
export async function autoReply(enq, settings = {}) {
  const out = [];
  const subject = fillT(settings.autoReplySubject || DEFAULT_SUBJECT, enq, settings);
  const body = fillT(settings.autoReplyBody || DEFAULT_BODY, enq, settings);
  const preview = (why) => console.log(`\n  ✉  Auto-reply NOT sent (${why}). It would say:\n  ── To: ${enq.email || enq.phone}\n  ── Subject: ${subject}\n${body.split("\n").map((l) => "  │ " + l).join("\n")}\n`);

  if (settings.autoReplyEmail !== "no") {
    if (!enq.email) out.push("email:skipped (no email in the form)");
    else if (!transport) { out.push("email:skipped (SMTP not set up)"); preview("SMTP is not set up in .env"); }
    else {
      try {
        await transport.sendMail({ from: CONFIG.smtp.from || CONFIG.smtp.user, to: enq.email, subject, text: body,
          html: `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#111;max-width:560px">${esc(body).replace(/\n/g, "<br>")}</div>` });
        out.push("email:sent");
      } catch (e) { out.push("email:failed (" + e.message + ")"); }
    }
  }
  if (settings.autoReplyWhatsapp === "yes") {
    const wa = CONFIG.whatsapp;
    if (!wa.token || !wa.phoneId) { out.push("whatsapp:skipped (WhatsApp Cloud API not set up)"); if (!out.some((x) => x.startsWith("email:skipped (SMTP"))) preview("WhatsApp Cloud API keys are not in .env"); }
    else {
      try {
        // WhatsApp only allows business-started chats with an approved template; {{1}} = first name
        const r = await fetch(`https://graph.facebook.com/v21.0/${wa.phoneId}/messages`, {
          method: "POST", headers: { authorization: `Bearer ${wa.token}`, "content-type": "application/json" }, signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({ messaging_product: "whatsapp", to: waNumber(enq.phone), type: "template",
            template: { name: wa.template, language: { code: wa.lang }, components: [{ type: "body", parameters: [{ type: "text", text: String(enq.name || "there").split(/\s+/)[0] }] }] } })
        });
        const j = await r.json().catch(() => ({}));
        out.push(r.ok ? "whatsapp:sent" : `whatsapp:failed (${j?.error?.message || r.status})`);
      } catch (e) { out.push("whatsapp:failed (" + e.message + ")"); }
    }
  }
  return out;
}
