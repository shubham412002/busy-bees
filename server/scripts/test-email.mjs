/**
 * Check the SMTP settings in .env by sending one real test email.
 *
 *   npm run test-email -- you@example.com
 *
 * Prints exactly what is wrong (no host, login refused, wrong port/secure combination…) so you can fix .env.
 * No database needed.
 */
import nodemailer from "nodemailer";
import { CONFIG } from "../config.mjs";

const to = process.argv[2];
const s = CONFIG.smtp;
const show = (k, v) => console.log(`  ${k.padEnd(12)} ${v}`);
console.log("\n  SMTP settings from .env:");
show("SMTP_HOST", s.host || "(empty)"); show("SMTP_PORT", s.port); show("SMTP_SECURE", s.secure);
show("SMTP_USER", s.user || "(empty)"); show("SMTP_PASS", s.pass ? "(set, hidden)" : "(empty)"); show("SMTP_FROM", s.from || "(empty — SMTP_USER is used)");

if (!s.host) { console.error("\n  ✗ SMTP_HOST is empty — fill in the SMTP_* lines in .env first.\n"); process.exit(1); }
if (s.port === 465 && !s.secure) console.warn("\n  ! Port 465 normally needs SMTP_SECURE=true.");
if (s.port === 587 && s.secure) console.warn("\n  ! Port 587 normally needs SMTP_SECURE=false.");
if (!to) { console.error("\n  ✗ Add the address to send the test to:  npm run test-email -- you@example.com\n"); process.exit(1); }

const t = nodemailer.createTransport({ host: s.host, port: s.port, secure: s.secure, auth: s.user ? { user: s.user, pass: s.pass } : undefined, connectionTimeout: 15_000, greetingTimeout: 10_000 });
try {
  await t.verify();
  console.log("\n  ✓ Connected and logged in to the mail server.");
  const info = await t.sendMail({ from: s.from || s.user, to, subject: "Busy Bee Studio — test email", text: "If you can read this, the website can send enquiry alerts and thank-you emails." });
  console.log(`  ✓ Test email sent to ${to} (server said: ${info.response}). Check the inbox and the spam folder.\n`);
} catch (e) {
  const m = e.message || String(e);
  console.error(`\n  ✗ ${m}`);
  if (/Invalid login|Username and Password not accepted|535/i.test(m)) console.error("    → Wrong user or password. Gmail needs an *app password* (myaccount.google.com/apppasswords), not your normal password.");
  else if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND/i.test(m)) console.error("    → Can't reach the server: check SMTP_HOST / SMTP_PORT (465 + SECURE=true, or 587 + SECURE=false).");
  else if (/wrong version number|SSL routines/i.test(m)) console.error("    → Port and SMTP_SECURE don't match: 465 needs true, 587 needs false.");
  console.error("");
  process.exit(1);
}
