import type { Metadata } from "next";

export const metadata: Metadata = { title: "How we protect you" };

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "Your account",
    items: [
      "Only @student.presidency.edu.bd and @pu.edu.bd addresses can register, and each address is confirmed with a 6-digit code that expires after 10 minutes",
      "Passwords are hashed with Argon2id, a one-way function. Nobody, including staff, can read your password",
      "New passwords are checked against known data breaches. Only the first 5 characters of a hash leave our server, never the password",
      "After 5 wrong attempts in 15 minutes the account is locked for 15 minutes and you get an email",
      "You can turn on an authenticator app for a second sign-in step, and sign out other devices from Settings",
    ],
  },
  {
    title: "Your personal data",
    items: [
      "University ID and phone number are encrypted with AES-256-GCM before they are stored. A database copy shows only ciphertext",
      "Other users never see your name or email. Room timelines show only the time, the status and a general purpose such as Club event",
      "IP addresses are stored only as keyed hashes, enough to spot attacks but not to identify you",
    ],
  },
  {
    title: "Staff access",
    items: [
      "Staff accounts are created by the system owner, never by self-registration",
      "Staff sign in on a separate page with a password and a mandatory authenticator code. Staff sessions end after 30 minutes of inactivity",
      "Access is checked on every request at three levels: the route, the page and the data layer",
    ],
  },
  {
    title: "Bookings and records",
    items: [
      "Two active bookings for the same room can never overlap. The database itself refuses the second one, even if both requests arrive at the same moment",
      "Every approval, rejection, cancellation and setting change is written to an audit log. Each entry is chained to the previous one with a keyed hash, so any edit is detectable, and the database refuses changes to old entries",
    ],
  },
  {
    title: "The website",
    items: [
      "HTTPS only, with a strict Content Security Policy and other browser security headers",
      "Every form is checked on the server as well as in your browser, and sign-in forms are protected against bots",
    ],
  },
];

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 lg:px-8">
      <h1 className="text-[28px] font-medium leading-8">How we protect you</h1>
      <p className="mt-4 text-base leading-[26px] text-fg-2">
        RoomVault handles university accounts and personal details. This page explains what we do with them, in plain
        terms.
      </p>
      <div className="mt-12 flex flex-col gap-12">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="text-base font-medium">{s.title}</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {s.items.map((item) => (
                <li key={item} className="border-l border-hairline-strong pl-4 text-sm text-fg-2">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-16 text-[13px] text-fg-3">
        Found a security problem? Please report it privately to the RoomVault team instead of posting it publicly.
      </p>
    </div>
  );
}
