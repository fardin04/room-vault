import "server-only";
import nodemailer from "nodemailer";
import { Resend } from "resend";
import { env } from "@/env";
import { dhakaDateKey } from "@/lib/time";
import { kv } from "@/server/security/store";
import type { Email } from "@/emails/templates";

// Priority and budget guard (LOGIC.md §11): P0 never throttled, P1 while today's count < 90, P2 while < 70.
export type EmailPriority = "P0" | "P1" | "P2";
const LIMIT: Record<EmailPriority, number> = { P0: Infinity, P1: 90, P2: 70 };

const resend = env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
const gmail =
  env.EMAIL_PROVIDER === "gmail" && env.GMAIL_USER && env.GMAIL_APP_PASSWORD
    ? nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD } })
    : null;

/** Returns true when sent. Skipped P1/P2 mail returns false; the in-app notification still carries the message. */
export async function sendEmail(to: string, email: Email, priority: EmailPriority): Promise<boolean> {
  const counterKey = `email:count:${dhakaDateKey(new Date())}`;
  const sentToday = Number((await kv.get(counterKey)) ?? 0);
  if (sentToday >= LIMIT[priority]) return false;

  if (!resend && !gmail) {
    if (process.env.VERCEL_ENV === "production") throw new Error("Email provider is not configured");
    // Local dev only: print instead of sending so the flow can be tested without an email account.
    console.info(`[dev email] to=${to} subject="${email.subject}"\n${email.text}`);
    return true;
  }

  const from = env.EMAIL_FROM ?? env.GMAIL_USER ?? "RoomVault <no-reply@localhost>";
  if (resend) {
    const { error } = await resend.emails.send({ from, to, subject: email.subject, text: email.text, html: email.html });
    if (error) throw new Error(`Email send failed: ${error.name}`);
  } else if (gmail) {
    try {
      await gmail.sendMail({ from, to, subject: email.subject, text: email.text, html: email.html });
    } catch (e) {
      // Off Vercel a rejected SMTP login must not block local testing; print like the no-provider case.
      if (process.env.VERCEL) throw e;
      console.warn(`[dev email] SMTP failed (${e instanceof Error ? e.message.split("\n")[0] : "error"}); printing instead`);
      console.info(`[dev email] to=${to} subject="${email.subject}"\n${email.text}`);
      return true;
    }
  }
  await kv.incr(counterKey, 48 * 60 * 60);
  return true;
}
