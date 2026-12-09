import { site } from "@/lib/site";
import { BRAND_LOGO_CID } from "@/lib/email/send";

/**
 * Simple, inline-styled HTML email templates (email clients need inline CSS).
 * Brand: Crimson Royal — deep red card + championship gold accent (see
 * lib/theme.ts / app/globals.css). Values are inline hex because email clients
 * don't support CSS custom properties.
 */

const NAVY = "#5c0a12"; // card background (red-800)
const NAVY_SOFT = "#7a0d18"; // insets / callouts (red-700)
const GOLD = "#F5B800"; // accent (gold-500)
const CREAM = "#fff1f2"; // body text (warm near-white on red)
const SLATE = "#f0b9bf"; // muted text on red
const CRIMSON = "#D7192D"; // brand red accent (red-500)
const PAGE_BG = "#fff1f2"; // outer page background (red-100 light tint)

/** Hidden inbox-preview text (shows next to the subject in most clients). */
function preheader(text: string): string {
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;height:0;width:0;">${escapeHtml(
    text,
  )}</div>`;
}

function shell(
  heading: string,
  bodyHtml: string,
  opts: { preview?: string } = {},
): string {
  return `
  ${opts.preview ? preheader(opts.preview) : ""}
  <div style="margin:0;padding:24px;background:${PAGE_BG};font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:${NAVY};border-radius:14px;overflow:hidden;border:1px solid #7a0d18;">
      <!-- Header / brand lockup -->
      <div style="padding:26px 32px;border-bottom:1px solid rgba(255,255,255,0.08);">
        <img src="cid:${BRAND_LOGO_CID}" alt="${site.shortName}" height="40" style="height:40px;width:auto;vertical-align:middle;display:inline-block;" />
        <span style="color:${CREAM};font-weight:bold;letter-spacing:2px;font-size:16px;margin-left:12px;vertical-align:middle;">${site.shortName}</span>
        <span style="color:${SLATE};font-size:11px;letter-spacing:2px;margin-left:8px;vertical-align:middle;">${site.season.toUpperCase()}</span>
      </div>
      <!-- Gold rule -->
      <div style="height:3px;background:${GOLD};"></div>
      <!-- Body -->
      <div style="padding:32px;">
        <h1 style="color:${CREAM};font-size:23px;margin:0 0 16px;">${heading}</h1>
        <div style="color:${CREAM};font-size:15px;line-height:1.6;">${bodyHtml}</div>
      </div>
      <!-- Footer -->
      <div style="padding:20px 32px;border-top:1px solid rgba(255,255,255,0.08);color:${SLATE};font-size:12px;line-height:1.5;">
        ${site.name} &middot; ${site.season}<br/>
        ${site.venue.full}
      </div>
    </div>
    <div style="max-width:560px;margin:12px auto 0;color:#9e6b70;font-size:11px;text-align:center;">
      This is an automated message about your ${escapeHtml(site.shortName)} registration.
    </div>
  </div>`;
}

export function confirmationEmail(
  fullName: string,
  registrationCode?: string,
): {
  subject: string;
  html: string;
} {
  return {
    subject: `We've received your ${site.shortName} ${site.season} registration`,
    html: shell(
      "Registration received",
      `<p style="margin:0 0 14px;">Hi ${escapeHtml(fullName)},</p>
       <p style="margin:0 0 14px;">Thanks for registering for <strong>${site.name} ${site.season}</strong>.
       Your details are in, and our reviewers will assess your CricHeroes profile and assign you a
       category ahead of the player auction.</p>
       ${
         registrationCode
           ? `<div style="margin:0 0 18px;padding:14px 18px;background:${NAVY_SOFT};border-left:3px solid ${GOLD};border-radius:6px;">
                <span style="color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;">Your registration ID</span><br/>
                <strong style="color:${CREAM};font-size:20px;letter-spacing:2px;">${escapeHtml(
                  registrationCode,
                )}</strong><br/>
                <span style="color:${SLATE};font-size:12px;">Keep this handy &mdash; quote it in any correspondence with us.</span>
              </div>`
           : ""
       }
       <p style="margin:0 0 14px;">We'll email you again once a decision is made. If you're selected by a
       franchise during the auction, the registration fee you agreed to on the form will apply.</p>
       <p style="margin:0;color:${SLATE};">See you on the pitch &mdash; ${site.venue.name}, ${site.venue.city}.</p>`,
      {
        preview: `Your ${site.shortName} ${site.season} registration is in &mdash; we'll be in touch after review.`,
      },
    ),
  };
}

/**
 * Internal notification sent to the partnerships inbox when a sponsor submits
 * the enquiry form. Reply-to is set to the sponsor's email by the caller, so a
 * reply goes straight back to them.
 */
export function sponsorEnquiryEmail(data: {
  contact_name: string;
  company: string;
  email: string;
  phone: string | null;
  tier_interest: string | null;
  message: string | null;
}): { subject: string; html: string } {
  const row = (label: string, value: string) =>
    `<tr>
       <td style="padding:8px 0;color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;width:130px;vertical-align:top;">${label}</td>
       <td style="padding:8px 0;color:${CREAM};font-size:15px;">${value}</td>
     </tr>`;
  return {
    subject: `New sponsor enquiry — ${data.company}`,
    html: shell(
      "New sponsor enquiry",
      `<p style="margin:0 0 16px;">A sponsor just submitted the enquiry form. Details below &mdash;
       reply to this email to reach them directly.</p>
       <table style="width:100%;border-collapse:collapse;border-top:1px solid rgba(255,255,255,0.08);">
         ${row("Contact", escapeHtml(data.contact_name))}
         ${row("Company", escapeHtml(data.company))}
         ${row("Email", `<a href="mailto:${escapeHtml(data.email)}" style="color:${GOLD};">${escapeHtml(data.email)}</a>`)}
         ${row("Phone", data.phone ? escapeHtml(data.phone) : "&mdash;")}
         ${row("Tier", data.tier_interest ? escapeHtml(data.tier_interest) : "&mdash;")}
         ${row("Message", data.message ? escapeHtml(data.message).replace(/\n/g, "<br/>") : "&mdash;")}
       </table>`,
      {
        preview: `${data.company} is interested${
          data.tier_interest ? ` in the ${data.tier_interest} tier` : ""
        }.`,
      },
    ),
  };
}

export function approvalEmail(
  fullName: string,
  category: string | null,
): { subject: string; html: string } {
  return {
    subject: `You're approved for the ${site.shortName} ${site.season} auction`,
    html: shell(
      "You're in the auction pool",
      `<p style="margin:0 0 14px;">Hi ${escapeHtml(fullName)},</p>
       <p style="margin:0 0 14px;">Great news &mdash; you've been
       <strong style="color:${GOLD};">approved</strong> for the ${site.name} ${site.season} auction.</p>
       ${
         category
           ? `<div style="margin:0 0 18px;padding:14px 18px;background:${NAVY_SOFT};border-left:3px solid ${GOLD};border-radius:6px;">
                <span style="color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;">Your assigned category</span><br/>
                <strong style="color:${CREAM};font-size:18px;">${escapeHtml(category)}</strong>
              </div>`
           : ""
       }
       <p style="margin:0 0 14px;">When the auction goes live, all franchises can bid to draft you into
       their squad. If you're picked, we'll be in touch about next steps and the registration fee.</p>
       <p style="margin:0;color:${SLATE};">Best of luck &mdash; you've earned your place in the pool.</p>`,
      {
        preview: `You're approved for the ${site.shortName} ${site.season} auction${
          category ? ` &mdash; category ${category}` : ""
        }.`,
      },
    ),
  };
}

/**
 * Sent to every approved player when the live auction begins, with the YouTube
 * live-stream link so they can watch franchises bid for them in real time.
 */
export function auctionLiveEmail(
  fullName: string,
  youtubeUrl: string,
): { subject: string; html: string } {
  return {
    subject: `🔴 The ${site.shortName} ${site.season} Auction is LIVE — watch now`,
    html: shell(
      "The auction is live",
      `<p style="margin:0 0 14px;">Hi ${escapeHtml(fullName)},</p>
       <p style="margin:0 0 14px;">The moment you registered for is here &mdash; the
       <strong>${site.name} ${site.season}</strong> player auction is
       <strong style="color:${GOLD};">LIVE now</strong>. All 14 franchises are at the table,
       bidding to draft players into their squads.</p>
       <p style="margin:0 0 22px;">Tune in to watch it unfold in real time &mdash; and see your name go up for grabs.</p>
       <p style="margin:0 0 22px;text-align:center;">
         <a href="${escapeHtml(youtubeUrl)}" style="display:inline-block;padding:14px 30px;background:${GOLD};color:${NAVY};font-weight:700;text-decoration:none;border-radius:6px;letter-spacing:0.5px;font-size:16px;">▶  Watch the Auction Live</a>
       </p>
       <div style="margin:0 0 20px;padding:14px 18px;background:${NAVY_SOFT};border-left:3px solid ${GOLD};border-radius:6px;">
         <span style="color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;">Live stream link</span><br/>
         <a href="${escapeHtml(youtubeUrl)}" style="color:${CREAM};font-size:14px;word-break:break-all;">${escapeHtml(youtubeUrl)}</a>
       </div>
       <p style="margin:0 0 14px;">If you're picked by a franchise, we'll be in touch about next steps and the
       registration fee you agreed to on the form.</p>
       <p style="margin:0;color:${SLATE};">Best of luck &mdash; see you on the pitch at ${site.venue.name}, ${site.venue.city}.</p>`,
      {
        preview: `The ${site.shortName} ${site.season} auction is live now — watch franchises bid in real time.`,
      },
    ),
  };
}

/**
 * Sent to a player the moment they're sold in the live auction — mirrors the
 * WhatsApp "sold" message. Includes the buying franchise when known.
 */
export function soldEmail(
  fullName: string,
  teamName?: string | null,
): { subject: string; html: string } {
  return {
    subject: `Congratulations — you've been picked in the ${site.shortName} ${site.season} auction`,
    html: shell(
      "You've been picked! 🏏",
      `<p style="margin:0 0 14px;">Hi ${escapeHtml(fullName)},</p>
       <p style="margin:0 0 14px;">Congratulations &mdash; you've just been
       <strong style="color:${GOLD};">sold in the ${site.name} ${site.season} auction</strong>!</p>
       ${
         teamName
           ? `<div style="margin:0 0 18px;padding:14px 18px;background:${NAVY_SOFT};border-left:3px solid ${GOLD};border-radius:6px;">
                <span style="color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;">Your franchise</span><br/>
                <strong style="color:${CREAM};font-size:18px;">${escapeHtml(teamName)}</strong>
              </div>`
           : ""
       }
       <p style="margin:0 0 14px;">Your new team will be in touch about next steps. Keep an eye on your
       phone and inbox &mdash; squad details and fixtures follow soon.</p>
       <p style="margin:0;color:${SLATE};">See you on the pitch &mdash; ${site.venue.name}${
         site.venue.city ? `, ${site.venue.city}` : ""
       }.</p>`,
      {
        preview: `You've been picked in the ${site.shortName} ${site.season} auction${
          teamName ? ` by ${teamName}` : ""
        }!`,
      },
    ),
  };
}

/**
 * Turn an admin-authored plain-text body into safe, nicely spaced HTML:
 * everything is HTML-escaped (no injection from the template or substituted
 * values), blank lines become paragraphs, and single newlines become <br/>.
 */
function formatBodyText(text: string): string {
  const paragraphs = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`,
    )
    .join("");
}

/**
 * Wrap an admin-composed announcement (custom heading + body) in the standard
 * branded email shell. Heading and body are plain text with {{placeholders}}
 * already substituted by the caller; both are escaped here. Used by the admin
 * "Notify Players" composer so admins control the copy without touching code.
 */
export function renderAnnouncementHtml(opts: {
  heading: string;
  bodyText: string;
  preview?: string;
}): string {
  return shell(escapeHtml(opts.heading), formatBodyText(opts.bodyText), {
    preview: opts.preview,
  });
}

export function rejectionEmail(
  fullName: string,
  reason: string,
): { subject: string; html: string } {
  return {
    subject: `Update on your ${site.shortName} ${site.season} registration`,
    html: shell(
      "Registration update",
      `<p style="margin:0 0 14px;">Hi ${escapeHtml(fullName)},</p>
       <p style="margin:0 0 14px;">Thank you for registering for ${site.name} ${site.season}. After review,
       we're unable to include you in the auction pool at this time.</p>
       <div style="margin:0 0 16px;padding:14px 18px;background:${NAVY_SOFT};border-left:3px solid ${CRIMSON};border-radius:6px;">
         <span style="color:${SLATE};font-size:12px;letter-spacing:1px;text-transform:uppercase;">Reason</span><br/>
         <span style="color:${CREAM};">${escapeHtml(reason)}</span>
       </div>
       <p style="margin:0;color:${SLATE};">We appreciate your interest and hope to see you in a future season.</p>`,
      {
        preview: `An update on your ${site.shortName} ${site.season} registration.`,
      },
    ),
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
