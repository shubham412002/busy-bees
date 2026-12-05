import nodemailer from "nodemailer";
import { CONFIG } from "../config.mjs";
import { esc } from "./util.mjs";

let transport = null;
if (CONFIG.smtp.host) {
  transport = nodemailer.createTransport({ host: CONFIG.smtp.host, port: CONFIG.smtp.port, secure: CONFIG.smtp.secure, auth: CONFIG.smtp.user ? { user: CONFIG.smtp.user, pass: CONFIG.smtp.pass } : undefined });
}

/** Email the studio about a new enquiry (only when SMTP is configured). Never throws. */
export async function notifyEnquiry(enq, settings) {
  const to = settings?.notifyEmail || (settings?.emails || [])[0];
  if (!transport || !to) return false;
  const rows = [["Name", `${enq.name || ""} ${enq.lastName || ""}`], ["Phone", enq.phone], ["Email", enq.email], ["Event", enq.eventType], ["Date", [enq.date, enq.endDate].filter(Boolean).join(" → ")], ["Location / venue", enq.location], ["Guests", enq.guests], ["Details", enq.story], ["Page", enq.page]].filter(([, v]) => v);
  try {
    await transport.sendMail({
      from: CONFIG.smtp.from || CONFIG.smtp.user, to, replyTo: enq.email || undefined,
      subject: `New enquiry: ${enq.eventType || "Photography"} — ${enq.name || "website visitor"}`,
      text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
      html: `<h2 style="font-family:Georgia,serif">New website enquiry</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td style="color:#777">${k}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>`
    });
    return true;
  } catch (e) { console.warn("Enquiry email failed:", e.message); return false; }
}
