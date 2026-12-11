/**
 * Lens & Layers — contact form backend (Google Apps Script)
 *
 * What it does for every enquiry sent from the website:
 *   1. Adds a row to the "Enquiries" tab of a Google Sheet.
 *   2. Emails the visitor a thank-you ("our team will get in touch").
 *   3. Optionally emails the team a notification (set TEAM_EMAIL below).
 *
 * Emails are sent from the Google account that deploys this script, so deploy it while signed in
 * as info@lensandlayers.in.
 *
 * Setup / after any edit:
 *   1. Paste this file into the Apps Script editor and fill in CONFIG.
 *      - If the script was opened from a Sheet (Extensions → Apps Script), leave SPREADSHEET_ID "".
 *      - If it is a standalone script (made at script.google.com), paste the ID of the sheet:
 *        docs.google.com/spreadsheets/d/<THIS PART>/edit
 *   2. Choose the function "setup" in the toolbar and press Run. Approve the permissions
 *      (Sheets + send email). It creates the tab and emails you a test message.
 *   3. Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy.
 *      (Execute as: Me · Who has access: Anyone.) The /exec URL stays the same.
 *
 * If the site shows an error, open Executions (left sidebar) to see the full message.
 */

const CONFIG = {
  /** Leave "" when this script is attached to the sheet; otherwise the sheet's ID. */
  SPREADSHEET_ID: "1vpvq2Qcy-NRGJIuBzCzMkPx8JfNn5yORFkgg_6vylJY",
  SHEET_NAME: "Enquiries",
  BRAND: "Lens & Layers Digital Solutions",
  /** Where team notifications go and where visitor replies land. Leave "" to skip notifications. */
  TEAM_EMAIL: "info@lensandlayers.in",
  WEBSITE: "https://lensandlayers.in",
};

// "Consent" is last so sheets created before it was added keep their existing columns.
const HEADERS = ["Submitted at", "Name", "Email", "Phone", "Company", "Services", "Message", "Page", "Email status", "Consent"];
const STATUS_COL = HEADERS.indexOf("Email status") + 1;
/** Wording shown next to the website's consent checkbox; stored with each enquiry as the DPDP Act consent record. */
const CONSENT_TEXT = "Agreed to use of details to respond to enquiry, per Privacy Policy (lensandlayers.in/privacy)";

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  let stage = "read";
  try {
    const p = (e && e.parameter) || {};

    // Honeypot: real visitors never fill this hidden field; bots usually do.
    if (p.website) return json({ ok: true });

    const data = {
      name: clean(p.name, 120),
      email: clean(p.email, 160).toLowerCase(),
      phone: clean(p.phone, 40),
      company: clean(p.company, 120),
      service: clean(p.service, 600),
      message: clean(p.message, 3000),
      page: clean(p.page, 300),
    };

    // DPDP Act, 2023: only process personal data the visitor has consented to share.
    if (p.consent !== "yes") return json({ ok: false, error: "Please tick the consent box so we can use your details to reply." });
    if (!data.name) return json({ ok: false, error: "Please enter your name." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) return json({ ok: false, error: "Please enter a valid email address." });

    // 1. Record first, so an email problem never loses an enquiry.
    stage = "sheet";
    const sheet = getSheet();
    sheet.appendRow([
      new Date(),
      safeCell(data.name),
      safeCell(data.email),
      safeCell(data.phone),
      safeCell(data.company),
      safeCell(data.service),
      safeCell(data.message),
      safeCell(data.page),
      "sending…",
      CONSENT_TEXT,
    ]);
    const row = sheet.getLastRow();

    // 2. Emails. Failures are logged on the row but the visitor still gets a success.
    stage = "email";
    let status = "sent";
    try {
      sendThankYou(data);
    } catch (mailErr) {
      console.error("Thank-you email failed:", mailErr);
      status = "failed: " + String(mailErr).slice(0, 200);
    }
    if (CONFIG.TEAM_EMAIL) {
      try {
        notifyTeam(data, sheet.getParent().getUrl());
      } catch (teamErr) {
        console.error("Team notification failed:", teamErr);
      }
    }
    sheet.getRange(row, STATUS_COL).setValue(status);

    return json({ ok: true });
  } catch (err) {
    console.error("Enquiry failed at stage '" + stage + "':", err);
    return json({
      ok: false,
      error: "Something went wrong. Please try again or email us directly. (ref: " + stage.toUpperCase() + ")",
    });
  } finally {
    lock.releaseLock();
  }
}

/** Visiting the /exec URL in a browser shows this, which is a quick way to check the deployment. */
function doGet() {
  return json({ ok: true, service: "Lens & Layers contact form" });
}

/**
 * Run once from the editor (select "setup" → Run). Grants permissions, creates the
 * Enquiries tab, and emails you a test so you know mail delivery works.
 */
function setup() {
  const sheet = getSheet();
  const me = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(me, CONFIG.BRAND + " contact form is connected", "Enquiries will be saved to:\n" + sheet.getParent().getUrl());
  console.log("OK — sheet: " + sheet.getParent().getUrl() + " · test email sent to " + me + " · emails left today: " + MailApp.getRemainingDailyQuota());
}

/* ---------- Emails ----------
 * Built from tables with inline styles, the only layout every mail app (Gmail, Outlook, Apple Mail)
 * shows the same way. The logo is a PNG on the website (WebP and SVG do not show everywhere).
 */
const MAIL = {
  BLUE: "#2337ff",
  INK: "#111111",
  LOGO: CONFIG.WEBSITE + "/email/logo-white.png",
  PHONE: "+91 70195 63706",
  WHATSAPP: "https://wa.me/917019563706",
  ADDRESS: "4th Floor, Site No. 19, Suvarna Heights, Suvarna Nagara, Doddabidarakallu, Bengaluru, Karnataka 560073",
  FONT: "Arial,Helvetica,sans-serif",
};

/** The page around every email: blue banner with the logo and a white heading, white card, dark footer. */
function mailShell(o) {
  const f = MAIL.FONT;
  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light only"><title>' + esc(o.title) + "</title></head>" +
    '<body style="margin:0;padding:0;background:#eef0f6">' +
    // Preview line shown next to the subject in the inbox
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0">' + esc(o.preheader) + "</div>" +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef0f6"><tr><td align="center" style="padding:24px 12px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff">' +
    // Banner
    '<tr><td style="background:' + MAIL.BLUE + ";padding:32px 36px 36px\">" +
    '<a href="' + CONFIG.WEBSITE + '" style="text-decoration:none"><img src="' + MAIL.LOGO + '" width="200" height="29" alt="Lens &amp; Layers Digital Solutions" style="display:block;border:0;width:200px;height:auto;color:#ffffff;font:bold 18px ' + f + '"></a>' +
    '<p style="margin:36px 0 10px;font:bold 12px/1.4 ' + f + ';letter-spacing:2px;text-transform:uppercase;color:#c9cfff">' + esc(o.kicker) + "</p>" +
    '<h1 style="margin:0;font:bold 28px/1.25 ' + f + ';color:#ffffff">' + esc(o.title) + "</h1>" +
    "</td></tr>" +
    // Content
    '<tr><td style="padding:32px 36px 36px;font:15px/1.65 ' + f + ";color:#333333\">" + o.body + "</td></tr>" +
    // Footer
    '<tr><td style="background:' + MAIL.INK + ";padding:28px 36px;font:13px/1.7 " + f + ';color:#b5b5b5">' +
    '<p style="margin:0 0 6px;font-weight:bold;color:#ffffff">' + esc(CONFIG.BRAND) + "</p>" +
    '<p style="margin:0 0 12px">Digital marketing and ad agency in Bangalore</p>' +
    '<p style="margin:0">' +
    '<a href="mailto:' + CONFIG.TEAM_EMAIL + '" style="color:#ffffff;text-decoration:none">' + CONFIG.TEAM_EMAIL + "</a>" +
    '&nbsp;&nbsp;|&nbsp;&nbsp;<a href="tel:' + MAIL.PHONE.replace(/[^\d+]/g, "") + '" style="color:#ffffff;text-decoration:none">' + MAIL.PHONE + "</a>" +
    '&nbsp;&nbsp;|&nbsp;&nbsp;<a href="' + CONFIG.WEBSITE + '" style="color:#ffffff;text-decoration:none">' + CONFIG.WEBSITE.replace(/^https?:\/\//, "") + "</a></p>" +
    '<p style="margin:12px 0 0;font-size:12px;color:#8a8a8a">' + esc(MAIL.ADDRESS) + "</p>" +
    "</td></tr></table>" +
    "</td></tr></table></body></html>"
  );
}

function mailButton(label, href) {
  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 4px"><tr>' +
    '<td style="background:' + MAIL.BLUE + '"><a href="' + href + '" style="display:inline-block;padding:14px 28px;font:bold 13px ' + MAIL.FONT +
    ';letter-spacing:1px;text-transform:uppercase;color:#ffffff;text-decoration:none">' + label + "</a></td></tr></table>"
  );
}

/** Label and value rows, for the enquiry summary. */
function mailRows(rows) {
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;border-top:1px solid #e3e5ee">' +
    rows
      .filter((r) => r[1])
      .map(
        (r) =>
          '<tr><td valign="top" style="width:110px;padding:12px 12px 12px 0;border-bottom:1px solid #e3e5ee;font:bold 12px/1.6 ' + MAIL.FONT +
          ';letter-spacing:1px;text-transform:uppercase;color:#8a8fa8">' + r[0] + '</td><td valign="top" style="padding:12px 0;border-bottom:1px solid #e3e5ee;font:15px/1.6 ' +
          MAIL.FONT + ';color:#111111">' + r[1] + "</td></tr>",
      )
      .join("") +
    "</table>"
  );
}

function thankYouHtml(d) {
  const first = d.name.split(/\s+/)[0];
  const steps = [
    ["We reply within one working day", "A real person from our team, not an auto-responder."],
    ["A short discovery call", "Your goals, audience and timeline in about 20 minutes."],
    ["Ideas, plan and quote", "A clear proposal with deliverables and pricing."],
  ];
  const body =
    '<p style="margin:0 0 16px">Hi ' + esc(first) + ",</p>" +
    '<p style="margin:0 0 24px">Thank you for reaching out. We have received your enquiry and our team will get in touch with you within one working day with ideas and next steps.</p>' +
    '<p style="margin:0;font:bold 12px/1.4 ' + MAIL.FONT + ';letter-spacing:2px;text-transform:uppercase;color:' + MAIL.BLUE + '">Your enquiry</p>' +
    mailRows([
      ["Services", esc(d.service)],
      ["Company", esc(d.company)],
      ["Message", esc(d.message).replace(/\n/g, "<br>")],
    ]) +
    '<p style="margin:32px 0 4px;font:bold 12px/1.4 ' + MAIL.FONT + ';letter-spacing:2px;text-transform:uppercase;color:' + MAIL.BLUE + '">What happens next</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    steps
      .map(
        (s, i) =>
          '<tr><td valign="top" style="width:44px;padding:14px 0 0"><div style="width:30px;height:30px;background:' + MAIL.BLUE +
          ";color:#ffffff;font:bold 13px/30px " + MAIL.FONT + ';text-align:center">0' + (i + 1) + "</div></td>" +
          '<td valign="top" style="padding:14px 0 0;font:15px/1.5 ' + MAIL.FONT + ';color:#555555"><strong style="color:#111111">' + s[0] + "</strong><br>" + s[1] + "</td></tr>",
      )
      .join("") +
    "</table>" +
    mailButton("Chat with us on WhatsApp", MAIL.WHATSAPP) +
    '<p style="margin:24px 0 0">Anything urgent? Simply reply to this email or call us on <a href="tel:' + MAIL.PHONE.replace(/[^\d+]/g, "") + '" style="color:' + MAIL.BLUE +
    ';text-decoration:none;font-weight:bold">' + MAIL.PHONE + "</a>.</p>" +
    '<p style="margin:24px 0 0">Warm regards,<br><strong style="color:#111111">The Lens &amp; Layers team</strong></p>';
  return mailShell({
    title: "Thank you, " + first + ".",
    kicker: "Enquiry received",
    preheader: "We have your enquiry and will get back to you within one working day.",
    body: body,
  });
}

function teamHtml(d, sheetUrl) {
  const tel = d.phone ? '<a href="tel:' + esc(d.phone.replace(/[^\d+]/g, "")) + '" style="color:' + MAIL.BLUE + ';text-decoration:none">' + esc(d.phone) + "</a>" : "";
  const body =
    '<p style="margin:0 0 20px">A new enquiry just came in from the website.</p>' +
    mailRows([
      ["Name", esc(d.name)],
      ["Email", '<a href="mailto:' + esc(d.email) + '" style="color:' + MAIL.BLUE + ';text-decoration:none">' + esc(d.email) + "</a>"],
      ["Phone", tel],
      ["Company", esc(d.company)],
      ["Services", esc(d.service)],
      ["Message", esc(d.message).replace(/\n/g, "<br>")],
      ["Page", esc(d.page)],
    ]) +
    mailButton("Reply to " + esc(d.name.split(/\s+/)[0]), "mailto:" + esc(d.email)) +
    '<p style="margin:20px 0 0;font-size:13px"><a href="' + sheetUrl + '" style="color:' + MAIL.BLUE + '">Open all enquiries in Google Sheets</a></p>';
  return mailShell({
    title: d.name,
    kicker: "New website enquiry",
    preheader: (d.service || "New enquiry") + " from " + d.name,
    body: body,
  });
}

function sendThankYou(d) {
  const text =
    "Hi " + d.name.split(/\s+/)[0] + ",\n\nThank you for reaching out. We have received your enquiry and our team will get in touch with you within one working day with ideas and next steps.\n\n" +
    "Anything urgent? Reply to this email or call " + MAIL.PHONE + ".\n\nWarm regards,\nThe Lens & Layers team\n" + CONFIG.WEBSITE;
  const opts = { to: d.email, subject: "Thank you for contacting " + CONFIG.BRAND, body: text, htmlBody: thankYouHtml(d), name: CONFIG.BRAND };
  if (CONFIG.TEAM_EMAIL) opts.replyTo = CONFIG.TEAM_EMAIL;
  MailApp.sendEmail(opts);
}

function notifyTeam(d, sheetUrl) {
  MailApp.sendEmail({
    to: CONFIG.TEAM_EMAIL,
    replyTo: d.email,
    name: "Lens & Layers website",
    subject: "New website enquiry: " + d.name + (d.service ? " (" + d.service + ")" : ""),
    body:
      "Name: " + d.name + "\nEmail: " + d.email + "\nPhone: " + (d.phone || "-") + "\nCompany: " + (d.company || "-") + "\nServices: " + (d.service || "-") +
      "\n\nMessage:\n" + (d.message || "-") + "\n\nSent from: " + (d.page || "-") +
      "\n\nAll enquiries: " + sheetUrl,
    htmlBody: teamHtml(d, sheetUrl),
  });
}

function getSpreadsheet() {
  if (CONFIG.SPREADSHEET_ID) return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      "This script isn't attached to a Google Sheet. Set CONFIG.SPREADSHEET_ID to your sheet's ID " +
        "(docs.google.com/spreadsheets/d/<ID>/edit), run setup, then deploy a new version.",
    );
  }
  return ss;
}

function getSheet() {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  } else if (sheet.getRange(1, HEADERS.length).getValue() !== HEADERS[HEADERS.length - 1]) {
    // Sheet made by an older version of this script: add any new header cells.
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight("bold");
  }
  return sheet;
}

function clean(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

/** Stop spreadsheet formula injection (values starting with = + - @ are stored as text). */
function safeCell(v) {
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
