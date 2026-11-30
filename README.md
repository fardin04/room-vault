# RoomVault — clash-proof, secure room booking for Presidency University

[Live site](https://room-vault.vercel.app) · [Full documentation (PDF)](RoomVault-Documentation.pdf) · WebFusion 2026 (PU CSE Fest) · Team 404 Mafia

Students, club representatives and teachers find classrooms, labs and seminar rooms, see exactly which times are taken, and request a booking. Staff approve or reject every request against written university rules. Double bookings are impossible: the database itself refuses the second one, even when two requests arrive at the same moment.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | `student.ayesha@student.presidency.edu.bd` | `DemoUser@2026` |
| Club rep (verified) | `rep.cyber@student.presidency.edu.bd` | `DemoUser@2026` |
| Teacher | `t.karim@pu.edu.bd` | `DemoUser@2026` |
| Admin | `admin.rahim@pu.edu.bd` | `DemoUser@2026` |
| Super admin | `superadmin@pu.edu.bd` | `SuperAdmin@2026` |

Students, club reps and teachers sign in at [/login](https://room-vault.vercel.app/login). Staff sign in only through the hidden staff gateway (`/s/<staff-gate-key>`) with an authenticator app; the gateway address is shared with judges directly. All demo accounts and seed data are listed in the documentation PDF.

## Core features

- **Verified PU accounts:** only `@student.presidency.edu.bd` and `@pu.edu.bd` addresses can register, confirmed with a 6-digit code sent by email. Staff accounts are never self-registered.
- **Room search:** type, date, time range, size and equipment filters in the URL; day strips and a day grid show booked and pending times.
- **Booking with live rules:** drag a time on the room's timeline; any broken rule is explained with the earliest valid start.
- **No overlaps, three layers:** a live check in the browser, a server pre-check with alternatives, and a PostgreSQL exclusion constraint.
- **Staff console:** request queue (keyboard A/R), approve and reject with optimistic locking, revoke (emergency revoke needs the room code), move, direct bookings, rooms, users, clubs, booking policy.
- **My bookings:** upcoming, pending, past and closed tabs, status history, cancel with a reason, reschedule in one atomic move.

## Booking rules

| Booking length | Request at least | Why |
|---|---|---|
| Up to 1 hour | 4 hours ahead | Matches the 4-hourly admin digest, so every request is seen in time |
| Up to 4 hours | 72 hours ahead | Workshops need setup and announcement |
| Up to 12 hours | 7 days ahead | Full-day events affect everyone else |
| Over 12 hours | Not allowed | Also a database CHECK |

15-minute steps, 30-minute minimum, room opening hours (default 7 AM–10 PM), up to 60 days ahead, capacity must fit, quotas per role (student 3, club rep 6, teacher 10), seminar rooms for club reps, teachers and staff, every day bookable. Pending requests hold their time.

## Security

- **Argon2id** password hashing (OWASP parameters) and a **breached-password check** (Have I Been Pwned, k-anonymity) with a strength meter.
- **AES-256-GCM** encryption of university ID and phone, with key versioning, row-bound AAD and an **HMAC blind index** for uniqueness.
- **Email OTP** verification and a PU-domain and role allow-list checked on the server.
- **Cloudflare Turnstile** bot protection on registration, sign-in, password reset and the staff gateway.
- **Hidden staff gateway** with constant-time key check; staff are refused on the public login, and staff pages and APIs return 404 to everyone else.
- **Mandatory authenticator-app (TOTP) two-step sign-in for staff** with backup codes; optional for everyone else.
- **Rate limits and progressive account lockout** with alert emails (Upstash Redis).
- **Sessions:** database sessions, secure cookies, 30-minute staff idle timeout, session manager and sign-out of other devices.
- **Role checks in three layers** (route, page, service), deny by default, 404 for anything you may not see, scoped queries against IDOR.
- **Browser hardening:** nonce-based CSP, HSTS preload, frame blocking, strict referrer and permissions policies; CSRF origin checks.
- **Tamper-evident audit log:** HMAC-SHA-256 chain, append-only through database triggers, "Verify integrity" check.
- **Monitoring and supply chain:** security event dashboard, validated environment, CodeQL, Dependabot, secret scanning.

Every control is described in detail in the documentation PDF.

## Extensions

Overlap Radar · smart alternatives · Race Lab (20 parallel requests, exactly 1 succeeds) · **AI slot advisor** (on demand: ranks free, allowed times by expected campus presence; Gemini writes the advice, template fallback) · live updates (Pusher, polling fallback) · email notifications with a daily budget guard · 4-hourly admin digest (GitHub Actions) · daily reminders and housekeeping (Vercel cron) · Google Calendar link, `.ics` download and live iCal feed · recurring weekly bookings · analytics (utilisation heatmap, CSV export) · notification centre · Ctrl+K command palette · light and dark themes · public "How we protect you" page

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 + Radix UI · Neon PostgreSQL · Drizzle ORM · Better Auth · Upstash Redis · Gmail SMTP · Cloudflare Turnstile · Pusher Channels · Google Gemini · Recharts · Vitest · Vercel · GitHub Actions

## Architecture

UI (pages, components) → Server Actions / REST route handlers (`/api/v1`) → services (all rules and authorisation) → repositories (SQL only) → PostgreSQL (constraints and triggers). The same pure policy and overlap code runs in the browser for instant feedback and on the server for enforcement.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # fill in the values (see the documentation PDF)
pnpm db:migrate
pnpm db:seed                 # 13 rooms, 6 clubs, 8 users, 24 bookings
pnpm dev
```

Checks: `pnpm lint && pnpm typecheck && pnpm test`.

## Team 404 Mafia

| Name | Student ID |
|---|---|
| Fardin Hasan Mayen | 232 321 038 |
| Rahul Hasan | 231 511 038 |

Department of CSE, Presidency University

© 2026 Team 404 Mafia. All rights reserved.
