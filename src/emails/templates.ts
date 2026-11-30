// Email templates: plain-text + minimal HTML, every value escaped.
// shortcut: hand-written HTML instead of React Email (its component packages are deprecated); move to React Email if templates grow.

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const FOOTER = "You received this because you use RoomVault at Presidency University.";

export type Email = { subject: string; text: string; html: string };

function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }, code?: string): string {
  return `<!doctype html><html><body style="margin:0;background:#fafafa;font-family:Arial,Helvetica,sans-serif;color:#171717">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px">
<tr><td style="padding:24px">
<p style="margin:0 0 16px;font-size:14px;font-weight:bold">RoomVault</p>
<h1 style="margin:0 0 16px;font-size:20px;font-weight:500">${esc(title)}</h1>
${code ? `<p style="margin:0 0 16px;font-family:'Courier New',monospace;font-size:28px;letter-spacing:4px">${esc(code)}</p>` : ""}
${paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:22px;color:#525252">${esc(p)}</p>`).join("")}
${cta ? `<p style="margin:20px 0 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#2f6b4f;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">${esc(cta.label)}</a></p>` : ""}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#737373">${esc(FOOTER)}</p>
</td></tr></table></body></html>`;
}

const text = (lines: string[]) => [...lines, "", FOOTER].join("\n");

export function otpEmail(code: string, purpose: "verify" | "reset"): Email {
  const what = purpose === "verify" ? "confirm your email address" : "reset your password";
  const lines = [`Use this code to ${what}. It expires in 10 minutes.`, "If you did not ask for it, you can ignore this email."];
  return {
    subject: `Your RoomVault code: ${code}`,
    text: text([`Your RoomVault code is ${code}`, "", ...lines]),
    html: layout("Your RoomVault code", lines, undefined, code),
  };
}

export function accountLockedEmail(appUrl: string, minutes: number): Email {
  const lines = [
    `Someone tried to sign in to your account with the wrong password several times, so it is locked for ${minutes} minutes.`,
    "If this was you, wait and try again, or reset your password. If it was not you, reset your password now.",
  ];
  return {
    subject: "Security alert: sign-in attempts on your account",
    text: text(["Security alert", "", ...lines, `Reset password: ${appUrl}/forgot-password`]),
    html: layout("Sign-in attempts on your account", lines, { label: "Reset password", url: `${appUrl}/forgot-password` }),
  };
}

export function staffSignInEmail(when: string, device: string): Email {
  const lines = [`Your staff account signed in to RoomVault at ${when} (Asia/Dhaka) from ${device || "an unknown device"}.`, "If this was not you, contact the system owner immediately."];
  return {
    subject: "New staff sign-in to RoomVault",
    text: text(["New staff sign-in", "", ...lines]),
    html: layout("New staff sign-in", lines),
  };
}

export function adminInviteEmail(appUrl: string, tempPassword: string): Email {
  const lines = [
    "A RoomVault staff account was created for you.",
    `Temporary password: ${tempPassword}`,
    "Sign in through the staff link your system owner gave you. You will set a new password and an authenticator app on first sign-in.",
  ];
  return { subject: "Your RoomVault staff account", text: text(lines), html: layout("Your staff account", lines, { label: "Open RoomVault", url: appUrl }) };
}

// ---- Booking decisions (Phase 4) ----

export type BookingEmailInfo = { code: string; room: string; when: string; link: string };

const bookingLines = (b: BookingEmailInfo) => [`Booking ${b.code}: ${b.room}, ${b.when} (Asia/Dhaka).`];

export function bookingApprovedEmail(b: BookingEmailInfo, note?: string | null): Email {
  const lines = [...bookingLines(b), "Your booking is approved.", ...(note ? [`Staff note: ${note}`] : [])];
  return { subject: `Approved: ${b.code} · ${b.room} · ${b.when}`, text: text([...lines, b.link]), html: layout("Booking approved", lines, { label: "View booking", url: b.link }) };
}

export function bookingRejectedEmail(b: BookingEmailInfo, reason: string, alternatives: string[]): Email {
  const lines = [...bookingLines(b), "Your request was not approved.", `Reason: ${reason}`, ...(alternatives.length ? ["Free alternatives:", ...alternatives.map((a) => `• ${a}`)] : [])];
  return { subject: `Not approved: ${b.code}, reason and alternatives inside`, text: text([...lines, b.link]), html: layout("Request not approved", lines, { label: "Find another time", url: b.link }) };
}

export function bookingRevokedEmail(b: BookingEmailInfo, reason: string, urgent: boolean): Email {
  const lines = [...bookingLines(b), "Staff cancelled this approved booking.", `Reason: ${reason}`];
  return {
    subject: urgent ? `[URGENT] Your booking ${b.code} at ${b.when} was revoked` : `Booking revoked: ${b.code}`,
    text: text([...lines, b.link]),
    html: layout(urgent ? "Urgent: booking revoked" : "Booking revoked", lines, { label: "View booking", url: b.link }),
  };
}

export function bookingRescheduledEmail(b: BookingEmailInfo, reason: string): Email {
  const lines = [...bookingLines(b), "Staff moved your booking to the time above. It stays approved.", `Reason: ${reason}`];
  return { subject: `Your booking ${b.code} moved to ${b.when}`, text: text([...lines, b.link]), html: layout("Booking moved", lines, { label: "View booking", url: b.link }) };
}

export function clubVerifiedEmail(club: string, link: string): Email {
  const lines = [`Staff confirmed your role in ${club}. Your requests now show a verified club badge.`];
  return { subject: "Your club role is verified", text: text([...lines, link]), html: layout("Club role verified", lines, { label: "Open RoomVault", url: link }) };
}

export function newRequestAdminEmail(b: BookingEmailInfo): Email {
  const lines = [...bookingLines(b), "A short-notice request is waiting for a decision. Short bookings only need 4 hours' notice, so it may start soon."];
  return { subject: `[Short notice] New request: ${b.room}, ${b.when}`, text: text([...lines, b.link]), html: layout("Short-notice request", lines, { label: "Review request", url: b.link }) };
}

// ---- Scheduled emails (Phase 5) ----

export function pendingDigestEmail(total: number, urgent: { line: string }[], link: string): Email {
  const lines = [
    `${total} room request${total === 1 ? " is" : "s are"} waiting for a decision.`,
    ...(urgent.length ? ["Starting within 6 hours:", ...urgent.map((u) => "• " + u.line)] : []),
  ];
  return {
    subject: `${total} pending room request${total === 1 ? "" : "s"}${urgent.length ? ` (${urgent.length} urgent)` : ""}`,
    text: text([...lines, link]),
    html: layout("Requests waiting for you", lines, { label: "Open the request queue", url: link }),
  };
}

export function bookingReminderEmail(b: BookingEmailInfo): Email {
  const lines = [...bookingLines(b), "Reminder: your booking is tomorrow. Cancel it if you no longer need the room so others can use it."];
  return { subject: `Tomorrow: ${b.room}, ${b.when}`, text: text([...lines, b.link]), html: layout("Your booking is tomorrow", lines, { label: "View booking", url: b.link }) };
}

export function bookingExpiredEmail(b: BookingEmailInfo): Email {
  const lines = [...bookingLines(b), "No decision was made before the start time, so this request expired. You can request another time."];
  return { subject: `No decision in time: ${b.code}`, text: text([...lines, b.link]), html: layout("Request expired", lines, { label: "Find another time", url: b.link }) };
}
