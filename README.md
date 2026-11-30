# RoomVault: clash-proof, secure room booking for Presidency University

[Live site](https://room-vault.vercel.app) · WebFusion 2026 (PU CSE Fest)

## What it does

Students, club representatives and teachers find classrooms, labs and seminar rooms, see exactly which times are taken, and request a booking. Staff approve or reject every request against written university rules. Double bookings are impossible: the database itself refuses the second one, even when two requests arrive at the same moment.

## Core features

- **Accounts and roles:** Student, Club Rep, Teacher, Admin, Super Admin. Only `@student.presidency.edu.bd` and `@pu.edu.bd` addresses can register, confirmed with an emailed 6-digit code. Staff accounts are never self-registered.
- **Room search:** filters for type, date, time range, size and equipment live in the URL. A list view with day strips and a day grid show booked and pending times.
- **Booking with live rules:** pick a time by dragging on the room's day timeline. The form explains any broken rule and offers the earliest valid start.
- **No overlaps, three layers:** a live overlap check in the browser, a server pre-check with alternatives, and a PostgreSQL exclusion constraint (`EXCLUDE USING gist (room_id WITH =, during WITH &&)`).
- **Staff console:** request queue (keyboard A/R), approve/reject with optimistic locking, revoke (emergency revoke within an hour needs the room code), move bookings, direct bookings, rooms, users, clubs, booking policy.
- **My bookings:** upcoming, pending, past and closed tabs; status history; cancel with a reason; reschedule (one atomic move).

## Booking rules

| Duration | Request at least |
|---|---|
| Up to 1 hour | 4 hours ahead |
| Up to 4 hours | 72 hours ahead |
| Up to 12 hours | 7 days ahead |
| Over 12 hours | Not allowed (also a database CHECK) |

15-minute steps, 30-minute minimum, room opening hours (default 7 AM–10 PM), up to 60 days ahead, capacity must fit, quotas per role (student 3, club rep 6, teacher 10), every day bookable. Pending requests hold their time.

## Security

- **Passwords:** hashed with Argon2id (memory-hard, OWASP parameters).
- **Personal data:** university ID and phone are encrypted with AES-256-GCM, with key versioning and AAD bound to row and column. An HMAC blind index keeps university IDs unique.
- **Sign-in:** email code verification, and authenticator-app two-step sign-in that is mandatory for staff (optional for everyone else).
- **Staff access:** staff sign in through a hidden gateway; the public login refuses staff accounts. Role checks run at three layers (route, page, data), deny by default, and anything you may not see returns 404.
- **Abuse protection:** rate limits, account lockout with an alert email, Cloudflare Turnstile, and a breached-password check (k-anonymity).
- **Sessions and browser:** database sessions with an idle timeout for staff and a session manager; nonce-based Content Security Policy, HSTS and strict security headers.
- **Audit trail:** a tamper-evident audit log, chained with HMAC-SHA-256, made append-only by database triggers, with a "Verify integrity" check.
- **Monitoring and supply chain:** a security event dashboard, CodeQL, Dependabot and secret scanning.

## Extensions

Overlap Radar · smart alternatives · Race Lab (20 parallel requests, exactly 1 succeeds) · live updates (Pusher, with a polling fallback) · email notifications with a daily budget guard · 4-hourly admin digest (GitHub Actions) · daily reminders and housekeeping (Vercel cron) · Google Calendar link, `.ics` download and live iCal feed · recurring weekly bookings · analytics (utilisation heatmap, CSV export) · notification centre · Ctrl+K command palette · light and dark themes · public "How we protect you" page

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 + Radix UI · Neon PostgreSQL · Drizzle ORM · Better Auth · Upstash Redis · Resend / Gmail SMTP · Pusher Channels · Recharts · Vitest · Vercel

## Architecture

UI (pages, components) → server actions / REST route handlers (`/api/v1`) → services (all rules and authorisation) → repositories (SQL only) → PostgreSQL. The same pure policy and overlap code runs in the browser for instant feedback and on the server for enforcement.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # fill in the values
pnpm db:migrate
pnpm db:seed                 # 13 rooms, 6 clubs, 8 users, 24 bookings
pnpm dev
```

Checks: `pnpm lint && pnpm typecheck && pnpm test`.

## Team

Presidency University, Department of CSE
