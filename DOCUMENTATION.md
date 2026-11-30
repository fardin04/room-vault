# RoomVault — Project Documentation

RoomVault is a secure, clash-proof room booking system for Presidency University. Students, club representatives and teachers find classrooms, labs and seminar rooms, see which times are taken, and request bookings. Staff admins approve or reject every request against written university rules. A super admin manages rooms, users, clubs, the booking policy and the security layer.

Built for WebFusion 2026 (PU CSE Fest).

- Live site: https://room-vault.vercel.app
- Repository: https://github.com/fardin04/room-vault

---

## Contents

1. [Core features](#1-core-features)
2. [Roles and permissions](#2-roles-and-permissions)
3. [User flows](#3-user-flows)
4. [Booking rules and the reasons behind them](#4-booking-rules-and-the-reasons-behind-them)
5. [Overlap prevention: three layers](#5-overlap-prevention-three-layers)
6. [Booking lifecycle](#6-booking-lifecycle)
7. [Security](#7-security)
8. [Extensions](#8-extensions)
9. [AI slot advisor](#9-ai-slot-advisor)
10. [Notifications and email](#10-notifications-and-email)
11. [Architecture](#11-architecture)
12. [Database](#12-database)
13. [API reference](#13-api-reference)
14. [Scheduled jobs](#14-scheduled-jobs)
15. [Design system](#15-design-system)
16. [Setup, environment and deployment](#16-setup-environment-and-deployment)
17. [Demo accounts and seed data](#17-demo-accounts-and-seed-data)
18. [Testing and verification](#18-testing-and-verification)
19. [Threat model and OWASP mapping](#19-threat-model-and-owasp-mapping)

---

## 1. Core features

| Feature | What it does |
|---|---|
| Verified PU accounts | Only `@student.presidency.edu.bd` (student, club rep) and `@pu.edu.bd` (teacher) addresses can register. Every account is confirmed with a 6-digit code sent by email. Staff accounts are never self-registered. |
| Room search | Filters for room type, date, time range, number of people, building and equipment. Filters live in the URL, so a search can be shared or bookmarked. A list view shows each room with a day strip of booked and pending times; a day grid shows all rooms at once. |
| Booking with live rules | The user drags a time range on the room's day timeline. Every rule is checked in the browser as the selection changes, and any broken rule is explained in plain words with the earliest valid start. |
| Clash-proof booking | Overlaps are blocked in three layers: the browser, the server and a PostgreSQL exclusion constraint. Two requests sent at the same instant cannot both succeed. |
| Staff console | Request queue with keyboard shortcuts, approve and reject with optimistic locking, revoke (emergency revoke inside the last hour requires typing the room code), move bookings, direct bookings, room management, club verification, analytics. |
| Super admin tools | Users, admin creation, clubs, booking policy editor, full audit log with integrity check, security event dashboard, Race Lab. |
| My bookings | Upcoming, pending, past and closed tabs; status history for every booking; cancel with a reason; reschedule in one atomic move. |
| Notifications | In-app notification centre, live updates, and email for decisions, reminders and security alerts. |

---

## 2. Roles and permissions

| Role | Email domain | How the account is created |
|---|---|---|
| Student | `@student.presidency.edu.bd` | Self-registration and email OTP |
| Club representative | `@student.presidency.edu.bd` | Self-registration with club and position; marked unverified until an admin verifies the club role |
| Teacher | `@pu.edu.bd` | Self-registration and email OTP; can mark "I moderate a club" |
| Admin | `@pu.edu.bd` | Created only by the super admin (or the seed script) |
| Super admin | `@pu.edu.bd` | Seed script or `pnpm admin:create` only |

| Capability | Student | Club rep | Teacher | Admin | Super admin |
|---|---|---|---|---|---|
| Browse rooms and booked times | yes | yes | yes | yes | yes |
| Book classrooms and labs | yes | yes | yes | direct | direct |
| Book seminar rooms | no | yes | yes | direct | direct |
| Active bookings at once | 3 | 6 | 10 | no limit | no limit |
| Recurring weekly bookings | no | up to 8 weeks | up to 12 weeks | up to 12 weeks | up to 12 weeks |
| Cancel and reschedule own bookings | yes | yes | yes | yes | yes |
| Calendar export and live iCal feed | yes | yes | yes | yes | yes |
| Authenticator two-step sign-in | optional | optional | optional | mandatory | mandatory |
| Request queue, approve, reject, revoke, move, direct booking, rooms, club verification, analytics, AI advisor | no | no | no | yes | yes |
| Users, admins, clubs, booking policy, full audit log, security dashboard, Race Lab | no | no | no | own audit entries only | yes |

Permissions are a deny-by-default map in `src/lib/rbac/permissions.ts`. A permission that is not listed is refused. A suspended account can do nothing, and changing a user's role or suspending them signs them out on every device immediately.

---

## 3. User flows

### 3.1 Registration
1. `/register`: full name, PU email, role (student or club rep for student addresses; teacher for `@pu.edu.bd`), department, university ID, optional phone, password and confirmation. Club reps choose their club and position; teachers can mark a club they moderate.
2. The password strength meter (zxcvbn) shows feedback while typing. On submit, the server checks the password against known breaches (Have I Been Pwned, k-anonymity).
3. Cloudflare Turnstile must pass before the request is accepted.
4. The server re-checks the email domain and the role allow-list, encrypts the university ID and phone with AES-256-GCM, hashes the password with Argon2id, and emails a 6-digit code.
5. `/verify-email`: the user enters the code (10-minute expiry, 5 attempts, resend after 60 seconds). Unverified accounts cannot sign in.

### 3.2 Sign-in
1. `/login`: email, password and Turnstile. Staff accounts are refused here with the same generic "Invalid email or password." message used for wrong passwords.
2. If the user enabled two-step sign-in, `/login/2fa` asks for the 6-digit authenticator code or a backup code.
3. Forgotten password: `/forgot-password` sends a reset code by email; `/reset-password` sets a new password and signs out other sessions.

### 3.3 Staff sign-in
1. Staff open the hidden gateway at `/s/<staff-gate-key>`. Any other key returns the normal 404 page and is logged as a `gate_probe` security event. There is no admin login link anywhere in the app.
2. Email, password and Turnstile. Only admin and super admin accounts are accepted here.
3. First sign-in: the staff member scans a QR code with Google Authenticator (or any TOTP app), confirms a code, and saves 10 single-use backup codes. Seeded and invited admins also choose a new password.
4. Every later sign-in: password, then the 6-digit authenticator code. A notification email is sent to the staff member after each staff sign-in.
5. Staff sessions end after 30 minutes without activity or 8 hours in total.

### 3.4 Finding and requesting a room
1. `/rooms`: filter by type, date, time, people and equipment. With a time range set, free rooms are listed first.
2. `/rooms/[roomId]`: room details and the day timeline with booked (approved) and pending blocks. Other people's bookings show only the time, status and a generic label such as "Club event"; names are never shown.
3. `/rooms/[roomId]/book`: drag on the timeline to choose a time. The Overlap Radar marks any overlapping segment in red with the exact overlap in minutes, and the form shows broken rules (too soon, too long, outside hours, over capacity) with the earliest valid start.
4. Title, purpose, description and number of attendees, then **Request booking**. Club reps and teachers can make the request weekly, see a per-week free or clash list, and skip clashing weeks.
5. The request is created as **Pending** and already holds the time, so nobody else can request an overlapping slot.

### 3.5 Staff review
1. `/admin/requests`: pending requests with mini timelines, filters, and keyboard shortcuts (A approve, R reject).
2. `/admin/requests/[id]`: the full request, the room's day, the requester's details (university ID and phone are decrypted for staff and each view is logged), history, and actions: approve, reject with a reason, revoke, move to another time, and the optional AI advisor.
3. If two admins decide the same request at the same moment, the second sees "Already approved by …" instead of overwriting the first decision.

### 3.6 After a decision
1. The requester gets an in-app notification, a live update if the page is open, and an email.
2. `/bookings`: tabs for upcoming, pending, past and closed. Each booking has its history, an `.ics` download, a Google Calendar link, cancel and reschedule.
3. A booking moved by the requester goes back to Pending for re-approval; a booking moved by staff keeps its status.

---

## 4. Booking rules and the reasons behind them

All times are stored in UTC and every rule is evaluated in Asia/Dhaka time. Every day of the week can be booked.

| Rule | Value | Reason |
|---|---|---|
| Time grid | Start and end on 15-minute marks | Keeps the timetable readable and makes back-to-back bookings line up exactly |
| Minimum length | 30 minutes | Shorter holds fragment the day and are better handled informally |
| Maximum length | 12 hours (also a database CHECK) | A room cannot be locked for days; anything longer is a series of separate requests |
| Opening hours | Inside the room's hours (default 07:00–22:00), same day, no crossing midnight | Matches when the building is open and staffed |
| Booking horizon | Up to 60 days ahead | Stops rooms being reserved for a whole semester before plans are real |
| Capacity | Attendees between 1 and the room's capacity | Safety and fair use of large rooms |
| Room type | Students book classrooms and labs; seminar rooms need a club rep, teacher or staff | Seminar rooms are scarce and used for events |
| Quota | Active bookings at once: student 3, club rep 6, teacher 10; a recurring series counts as 1 | Prevents one person holding many rooms |
| Intervals | Half-open `[start, end)` | A booking ending 11:00 and another starting 11:00 do not clash |

### 4.1 Lead time: how far ahead a request must be made

| Booking length | Request at least | Example |
|---|---|---|
| 30 minutes to 1 hour | 4 hours before start | At 10:00, the earliest 1-hour booking starts at 14:00 |
| Over 1 hour up to 4 hours | 72 hours before start | A 3-hour workshop on Friday 10:00 must be requested by Tuesday 10:00 |
| Over 4 hours up to 12 hours | 7 days before start | A full-day seminar is requested a week ahead |
| Over 12 hours | Not allowed | Refused in the browser, on the server and by the database |

Why lead time scales with length: a longer booking has a bigger effect on everyone else and usually needs more preparation (setup, announcements, equipment, security staff), so staff need more time to review it. The 4-hour tier matches the 4-hourly admin digest email, so even the shortest request reaches an admin inbox before it is due.

When a rule fails, the server answers `422 POLICY_VIOLATION` with a list of violation codes and the earliest valid start, and the form shows the same explanation with a button to use that time. The rules are pure functions in `src/lib/policy/` and run identically in the browser and on the server; the server result is the one that counts.

### 4.2 Changing and cancelling

| Action | Rule |
|---|---|
| Cancel (requester) | Own pending or approved booking, any time before it starts, reason of at least 10 characters. The time is freed instantly. |
| Reschedule (requester) | Allowed until 1 hour before start for bookings up to 1 hour, 3 hours before for up to 4 hours, 6 hours before for longer ones. The new time passes every normal rule. An approved booking returns to Pending. |
| Reschedule (staff) | Any pending or approved booking with a reason. Length, hours, capacity and overlap still apply; lead time and quota do not. Status is kept and the requester is emailed. |
| Revoke (staff) | Approved bookings only, reason required. Inside the last hour before start it is an emergency revoke: staff must type the room code, and the requester gets an urgent email. Not possible after the start. |
| Direct booking (staff) | Approved immediately. Skips lead time, quota and room-type rules, never length, hours, capacity or overlap. |

A reschedule is one database update. If the new time clashes, the update is rolled back and the original booking stays exactly as it was.

### 4.3 Booking policy editor
The super admin can change lead times, booking horizon, quotas and the revoke cut-off at `/admin/settings`. New rules apply to new requests immediately; "Reset to defaults" restores the values above. Each change is written to the audit log.

---

## 5. Overlap prevention: three layers

| Layer | Where | What it does |
|---|---|---|
| 1. Overlap Radar | Browser | As the user drags, overlapping segments turn red with the exact overlap in minutes; the request button is disabled with the reason. |
| 2. Server pre-check | Booking service | Re-runs every rule, finds conflicts and answers `409 BOOKING_CONFLICT` with the conflicting times (time, status and generic label only) plus alternatives: the closest free times in the same room and similar free rooms at the same time. |
| 3. Database guarantee | PostgreSQL | `bookings_no_overlap`: `EXCLUDE USING gist (room_id WITH =, during WITH &&) WHERE status IN ('pending','approved')`. Of two simultaneous transactions for the same time, only one can commit; the other fails with error `23P01`, which the app turns into a conflict response marked "blocked by the database". |

Overlap rule: two bookings clash when `a.start < b.end && b.start < a.end`. Pending and approved bookings both hold their time, so there are never two competing pending requests for the same slot.

The database also enforces CHECK constraints: end after start, length between 30 minutes and 12 hours, attendees above zero, and room closing time after opening time. Even a bug in application code cannot store an invalid booking.

**Race Lab** (`/admin/race-lab`, super admin) proves layer 3 live: it fires 20 booking requests for the same slot at the same moment, each in its own transaction and without the server pre-check, on a hidden demo room. The result is always 1 created and 19 rejected by the database, with per-request timings. "Reset demo room" clears only that room.

---

## 6. Booking lifecycle

```
[request] → PENDING ── approve ──→ APPROVED ── end passes ──→ COMPLETED
               │                       │
               ├── reject ──→ REJECTED │
               ├── cancel ──→ CANCELLED ←── cancel ──┤
               ├── start passes, no decision → EXPIRED
               │                       └── revoke ──→ REVOKED
               └── reschedule: requester → PENDING · staff → status kept
```

| Status | Holds the time | Meaning |
|---|---|---|
| Pending | yes | Waiting for staff |
| Approved | yes | Confirmed |
| Rejected | no | Declined by staff with a reason |
| Cancelled | no | Withdrawn by the requester with a reason |
| Revoked | no | An approved booking cancelled by staff with a reason |
| Expired | no | Pending when its start time passed |
| Completed | no | Approved booking that has ended |

Every change writes a `booking_events` row (from, to, actor, note, old and new times) and an audit log entry in the same transaction. Statuses are shown with an icon, a word and a colour, never colour alone.

---

## 7. Security

The security layer is built so each control can be demonstrated. Terms used precisely: **hashing** is one-way (passwords), **encryption** is reversible with a key (personal data), and the audit log is **HMAC-chained**.

### 7.1 Passwords: Argon2id
- Hashed with Argon2id through `@node-rs/argon2`: memory 19,456 KiB, 2 iterations, parallelism 1, 32-byte output, random 16-byte salt per password (OWASP-recommended parameters).
- Stored as a PHC string (`$argon2id$v=19$m=19456,t=2,p=1$…`). Hashes are never logged or returned by any API.
- Length 10–128 characters with no composition rules, following NIST SP 800-63B. A zxcvbn strength meter gives live feedback.
- **Breached-password check**: on registration, reset and change, the password is checked against Have I Been Pwned using k-anonymity; only the first 5 characters of its SHA-1 hash leave the server.
- Changing or resetting the password signs out every other session.

### 7.2 Personal data: AES-256-GCM field encryption
- University ID and phone number are encrypted before they reach the database (`src/server/crypto/field-encryption.ts`).
- AES-256-GCM with a random 12-byte IV per value and a 16-byte authentication tag. Any change to the ciphertext makes decryption fail.
- Additional authenticated data is `table:column:userId`, so a ciphertext copied into another row or column cannot be decrypted.
- Key versioning: values are stored as `v1:<iv>:<tag>:<ciphertext>`, keys are a versioned set, and a new key version can be added and made active without breaking old values.
- **Blind index**: university IDs must be unique, but the plain value is never stored. An HMAC-SHA-256 of the normalised ID is stored with a unique constraint, so duplicates are refused without decrypting anything.
- Decrypted values appear only on the owner's profile and on staff detail pages, and every staff view is audited as `user.pii_view`.

### 7.3 Verified identity: email OTP and domain allow-list
- Email addresses are lower-cased and must end in a PU domain; any other domain gets "Use your PU email address."
- The role is checked against a per-domain allow-list on the server. Sending `admin` or `super_admin` from the browser is rejected.
- A 6-digit one-time code is emailed (Gmail SMTP): 10-minute expiry, 5 attempts, resend after 60 seconds, at most 3 codes per 10 minutes. Codes are stored hashed.
- Unverified accounts cannot sign in.

### 7.4 Bot protection: Cloudflare Turnstile
- Cloudflare Turnstile protects registration, sign-in, the staff gateway and the forgot-password form.
- The widget token is verified on the server against Cloudflare's siteverify endpoint with the secret key; a failed or missing token stops the request and logs a `captcha_failed` security event.
- The Content Security Policy allows only `https://challenges.cloudflare.com` for the widget's script and frame.

### 7.5 Hidden staff gateway
- There is no `/admin/login` page and no link to staff sign-in anywhere. Every `/admin/**` page and every `/api/v1/admin/**` endpoint returns 404 to anyone who is not signed in as staff, so their existence is not confirmed.
- Staff sign in only at `/s/<staff-gate-key>`. The key is compared in constant time (`timingSafeEqual`); a wrong key returns the normal 404 page and records a `gate_probe` event.
- The public `/login` refuses staff accounts with the generic error, after a dummy password check so the response time does not reveal that the account exists. Staff credentials are useless on the public page.
- The gateway has its own rate limit (3 attempts per minute per IP) and Turnstile.
- The gateway hides the login from scanners; the actual protection is the password, the mandatory authenticator code, role checks and rate limits behind it.

### 7.6 Two-step sign-in: authenticator app (TOTP)
- RFC 6238 time-based codes (30 seconds, 6 digits), issuer "RoomVault", working with Google Authenticator, Microsoft Authenticator and similar apps.
- **Mandatory for admin and super admin**: until it is set up, staff are taken straight to enrolment (QR code, confirmation code, 10 single-use backup codes shown once).
- Optional for students, club reps and teachers in `/settings/security`.
- Failed codes count toward account lockout and record `totp_failed`.
- A super admin can reset another staff member's authenticator; `pnpm admin:create` restores access to the super admin account if its phone is lost.

### 7.7 Rate limiting and account lockout
Sliding-window limits stored in Upstash Redis, keyed by hashed IP or hashed email:

| Action | Limit |
|---|---|
| Sign-in per IP | 5 per minute |
| Sign-in per email | 10 per 15 minutes |
| Staff gateway per IP | 3 per minute |
| Registration per IP | 3 per hour |
| OTP send per email | 3 per 10 minutes |
| OTP verify per email | 5 per 10 minutes |
| Booking requests per user | 10 per minute |
| Availability checks per user | 60 per minute |
| Staff decisions per admin | 60 per minute |
| AI advisor runs per admin | 6 per minute |
| General API per user | 120 per minute |

- **Lockout**: 5 failed password or authenticator attempts in 15 minutes lock the account for 15 minutes; a second lockout within 24 hours locks it for 1 hour.
- The account owner gets an alert email, an `account_locked` event is recorded, and the response stays generic. The super admin can unlock an account.
- Over-limit responses are `429` with `Retry-After` and record `rate_limited`.

### 7.8 Sessions
- Database-backed sessions with random tokens in an HttpOnly, Secure, SameSite=Lax cookie.
- Users: 7-day sessions refreshed daily.
- Staff: 30-minute idle timeout and 8-hour absolute limit.
- `/settings/security` lists active sessions (device, browser, last active) with "Sign out" per session and "Sign out all other devices".
- Sessions are checked against the database on every request, so a role change, suspension or password change takes effect immediately.

### 7.9 Role checks in three layers
1. `src/proxy.ts`: route class and session cookie presence, before any page renders.
2. Layouts and pages: `requireUser()` and `requireStaff()` load the full session from the database and check the role; a wrong role shows 404 and records `forbidden_access`.
3. Services: every service function starts with `assertCan(actor, permission)`.

Resources the caller may not see return 404, not 403, so they cannot be discovered by probing.

### 7.10 Data access (IDOR) and privacy
- Every booking and notification query is scoped to its owner unless the caller is staff. Another user's booking URL returns 404.
- Primary keys are random UUIDs and booking codes are random (`RV-` plus 5 characters from an unambiguous alphabet).
- Public availability shows time, status and a generic purpose label only. Conflict messages never include another user's name.
- IP addresses are stored only as HMAC values, enough to correlate attacks and useless for identifying people.
- Calendar feed tokens and one-time codes are stored as hashes.
- Logs and audit entries never contain passwords, one-time codes, tokens or decrypted personal data.

### 7.11 CSRF
- SameSite=Lax cookies block cross-site form posts with the session.
- Server Actions check the Origin header automatically.
- Every non-GET API route calls `assertSameOrigin(req)`; a foreign origin returns 404 and records `csrf_blocked`.
- Allowed origins are the deployed domain (and `http://localhost:3000` when running locally).
- No GET request ever changes data.

### 7.12 Browser hardening: security headers
Set on every response in `src/proxy.ts`:

- Content Security Policy with a fresh nonce per request: `default-src 'self'`; scripts only from `'self'`, the nonce, `'strict-dynamic'` and Cloudflare Turnstile; `connect-src` limited to the app, Pusher and Turnstile; `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`, `object-src 'none'`, `upgrade-insecure-requests`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`
- The `X-Powered-By` header is disabled.

### 7.13 Input validation and injection
- Every request body, route parameter and query string is validated with Zod; unknown keys are stripped and lengths are bounded. One schema per input is shared by the browser and the server.
- All SQL goes through Drizzle's parameterised queries. Search uses `ILIKE` with `%` and `_` escaped.
- React escapes all output and `dangerouslySetInnerHTML` is not used anywhere. Email templates escape every inserted value.
- CSV exports neutralise spreadsheet formula injection (cells starting with `=`, `+`, `-` or `@` are prefixed).
- Errors use typed classes and one mapper, so internal details and stack traces never reach the client.

### 7.14 Tamper-evident audit log
- Every security-relevant action is recorded: sign-ins and failures, registration, verification, two-step changes, every booking change, room and policy changes, role and status changes, personal data views, Race Lab runs, AI advisor runs and scheduled jobs.
- Each entry stores `hash = HMAC-SHA-256(key, previous_hash || canonical JSON of the entry)`, starting from 64 zeros. Changing, removing or reordering any entry breaks every hash after it.
- The HMAC key lives outside the database, so someone with database access alone cannot rebuild a valid chain.
- Appends take a PostgreSQL advisory lock, so two writers never fork the chain.
- Database triggers make `audit_logs` append-only: `UPDATE`, `DELETE` and `TRUNCATE` raise an error.
- `/admin/audit` → **Verify integrity** (and `pnpm audit:verify`) recomputes the chain and reports "Chain intact" with the number of entries, or the first broken entry.

### 7.15 Security event dashboard
`/admin/security` (super admin) shows counters for failed sign-ins, active lockouts, rate-limit hits, forbidden access attempts, gateway probes and captcha failures, a 7-day chart per type and the latest events with IPs shown as a short HMAC prefix. It updates live.

Event types: `login_failed`, `account_locked`, `rate_limited`, `forbidden_access`, `gate_probe`, `captcha_failed`, `otp_failed`, `totp_failed`, `csrf_blocked`.

### 7.16 Secrets, configuration and supply chain
- Secrets exist only in environment variables, validated at start-up by a Zod schema in `src/env.ts`; the app refuses to start with a missing or malformed value, and error messages name the variable but never print its value.
- No secret uses the `NEXT_PUBLIC_` prefix. `.env*` files are gitignored except `.env.example`, which contains names only.
- GitHub Actions CI runs lint, typecheck, tests and `pnpm audit` on every push; CodeQL scans the code; Dependabot keeps npm packages and GitHub Actions updated weekly; the lockfile is committed.

### 7.17 Secure integrations
- Scheduled job endpoints require `Authorization: Bearer <CRON_SECRET>`, compared in constant time, and are safe to run twice.
- Live updates use Pusher private channels (`private-user-{id}`, `private-staff`, `private-staff-security`) authorised by `/api/realtime/auth` against the signed-in user; public room channels carry no personal data.
- The server only calls fixed endpoints (Cloudflare, Have I Been Pwned, Gmail SMTP, Pusher, Gemini) and never fetches a user-supplied URL.
- The AI advisor sends only anonymous facts to Gemini (section 9).

---

## 8. Extensions

| Extension | Description |
|---|---|
| Overlap Radar | Live red overlap segments with exact minutes while dragging on the timeline, with a striped pattern so it does not rely on colour alone |
| Smart alternatives | On a clash: the closest free times of the same length in the same room, and similar free rooms at the same time, each with a "Use this" button |
| Race Lab | 20 simultaneous requests, exactly 1 succeeds; proves the database constraint live |
| Live updates | Pusher Channels push booking decisions, new requests and availability changes; pages refresh their data without a reload, with a 15-second polling fallback |
| Notification centre | In-app notifications with unread count, mark one or all as read |
| Email notifications | Decisions, revokes, moves, expiries, reminders and security alerts, with a daily budget guard |
| Pending digest | Every 4 hours (GitHub Actions) each admin gets one email listing pending requests, urgent ones first |
| Daily reminders and housekeeping | Daily Vercel cron sends "tomorrow" reminders and stores expired and completed statuses |
| Calendar | Google Calendar link, `.ics` download per booking, and a private live iCal feed URL that can be rotated or revoked |
| Recurring bookings | Weekly series with a per-week free or clash preview and skip; the whole series is created in one transaction |
| Analytics | Utilisation per room, rooms-by-hour heatmap, bookings by type, purpose and role, approval rate, median decision time, cancellation rate, peak hours; CSV export |
| Command palette | Ctrl+K / ⌘K: jump to rooms, bookings by code and pages |
| Light and dark themes | Both designed and checked |
| "How we protect you" page | `/security`: a public explanation of the security controls |
| AI slot advisor | On-demand campus-presence advice for a request (section 9) |

---

## 9. AI slot advisor

An optional tool for staff. When an admin wants to suggest a better time to a requester, for example because few students are on campus at the requested time, they run the advisor for that request. It is not run automatically, and nothing is sent to the requester; the admin reads the advice and contacts the requester by email or message.

### Where it is
- **Request page** (`/admin/requests/[id]`): "Campus presence advice" → **Check with AI**.
- **AI advisor page** (`/admin/ai`, in the staff menu): every upcoming pending request in a list; open one and press **Check with AI** to run the audit.

### How it works
1. **Campus presence data.** Sample timetable data gives the expected share of students on campus for each weekday and hour: classes Sunday to Thursday with the busiest hours late morning, quieter Thursday afternoons, Friday as the weekend and Saturday as a half day. The screen labels it as sample data.
2. **Valid times only.** The advisor looks at the days around the requested date and lists start times in the same room that are free, inside the room's hours, at or after the earliest start allowed by the lead-time rule, and within the booking horizon. It keeps the best time per day and ranks them by expected presence. The top three are always bookable.
3. **Explanation.** Google Gemini (`gemini-3.1-flash-lite` through the Gemini API) receives anonymous facts only (room type, seats, attendee count, purpose, the requested time, the alternatives and their percentages) and writes 3 to 5 sentences: whether the requested time is likely to reach students, how the alternatives compare, and which one to suggest. Names, emails, university IDs, titles and descriptions never leave the server, which also prevents prompt injection through booking text.
4. **Fallback.** If Gemini is unavailable (no key, quota reached, timeout after 12 seconds or an error), the same times are shown with a template explanation, labelled "Template (AI not available)".
5. **Result screen.** The requested time and up to three alternatives with expected presence bars (the best one highlighted), the written advice, its source ("Written by Gemini" or "Template"), and a **Copy text** button.
6. **Controls.** Staff only, 6 runs per minute per admin, each run audited as `ai.advice` (the source and number of suggestions, not the text). Output is rendered as plain text.

Code: `src/lib/booking/advisor.ts` (presence data and ranking, unit-tested), `src/server/ai/gemini.ts` (API client), `src/server/services/ai-advisor.service.ts`, `POST /api/v1/admin/bookings/{id}/advice`, `src/components/admin/ai-advisor.tsx`, `src/app/admin/ai/page.tsx`.

---

## 10. Notifications and email

| Event | Requester | Staff | Email |
|---|---|---|---|
| Registration and reset codes | — | — | always |
| Request submitted | in-app confirmation | live toast | admins emailed only for short-notice requests (1 hour or less); others go in the digest |
| Approved or rejected (with reason and alternatives) | in-app and live | live | yes |
| Revoked | in-app and live | — | yes; `[URGENT]` subject for emergency revokes |
| Moved by staff | in-app and live | — | yes |
| Expired without a decision | in-app | — | yes |
| Tomorrow reminder | in-app | — | yes, when budget allows |
| Pending digest | — | in-app | every 4 hours, only if something is pending |
| Account locked | — | — | to the account owner |
| New staff sign-in | — | — | to that staff member |
| Club rep verified | in-app | — | yes |

**Email budget guard.** A daily counter in Redis keeps the free sending limits safe: security and one-time-code emails (P0) are always sent, decision emails (P1) while the day's count is under 90, reminders (P2) while it is under 70. When an email is skipped, the in-app notification still carries the message.

Emails are sent through Gmail SMTP with an app password (Resend is supported as an alternative provider). Every email has a plain-text part, the booking code, room, date and time in Dhaka time and one link. On a local machine without working SMTP, emails are printed to the terminal so every flow can still be tested.

---

## 11. Architecture

### 11.1 Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript strict |
| Styling | Tailwind CSS v4, Radix UI primitives, lucide icons, IBM Plex Sans and Mono |
| Database | Neon PostgreSQL, Drizzle ORM, WebSocket pool for transactions |
| Authentication | Better Auth (email OTP, two-factor), Argon2id via `@node-rs/argon2` |
| Validation | Zod v4 |
| Rate limits and counters | Upstash Redis (`@upstash/ratelimit`) |
| Email | Gmail SMTP via Nodemailer (Resend supported) |
| Bot protection | Cloudflare Turnstile |
| Realtime | Pusher Channels |
| AI | Google Gemini API (Google AI Studio key) |
| Dates | date-fns with `@date-fns/tz` (Asia/Dhaka) |
| Charts | Recharts |
| Calendar | `ics` |
| Command palette | cmdk |
| Tests | Vitest |
| Hosting and CI | Vercel (app and daily cron), GitHub Actions (CI, digest, CodeQL), Dependabot |

All services run on free tiers.

### 11.2 Layers

```
Browser (pages, components)
   │  Server Actions  ·  REST route handlers (/api/v1)
   ▼
Services (src/server/services)      ← every business rule and authorisation check
   ▼
Repositories (src/server/db/repos)  ← SQL only
   ▼
PostgreSQL (constraints, triggers)  ← final guarantee
```

- Pages and components never query the database.
- Actions and route handlers stay thin: validate input, call a service, map errors.
- `src/lib/**` is pure and runs in both browser and server (policy engine, overlap maths, advisor ranking, time helpers, validation schemas, permission map).
- Every file in `src/server/**` imports `server-only`, so server code cannot be bundled into the browser.
- Typed errors (`ValidationError`, `PolicyError`, `ConflictError`, `NotFoundError`, `RateLimitError`, `AlreadyDecidedError`) are turned into HTTP JSON by one mapper.

### 11.3 Folder layout

```
src/
  app/
    (public)/        landing, public room search, /security
    (auth)/          login, 2FA, register, verify-email, forgot/reset password
    (app)/           dashboard, rooms/[roomId]/book, bookings, notifications, settings
    admin/           staff console (requests, bookings, rooms, analytics, AI advisor, audit,
                     users, clubs, security, settings, race-lab, notifications)
    s/[gateKey]/     hidden staff sign-in and 2FA
    api/             /api/v1 REST, /api/cron, /api/cal, /api/realtime, /api/health
  components/        ui, layout, booking, rooms, admin, auth, notifications, realtime
  lib/               policy, booking (overlap, alternatives, advisor), rbac, validation, time, format
  server/
    actions/         Server Actions
    services/        business rules and authorisation
    db/              schema, client, repositories
    auth/            Better Auth setup, session helpers, assertCan
    crypto/          AES-256-GCM field encryption, blind index, tokens
    security/        rate limits, lockout, Turnstile, origin check, security events
    audit/           HMAC audit chain and verification
    notify/          email, in-app notifications, Pusher
    ai/              Gemini client
  emails/            escaped HTML and text email templates
  env.ts             validated environment
  proxy.ts           security headers, nonce CSP, route protection
drizzle/             SQL migrations
scripts/             seed, create super admin, verify audit chain
tests/               Vitest unit tests
```

### 11.4 Local and production URLs
`APP_URL_LOCAL` and `APP_URL_PRODUCTION` are both set in the environment. On Vercel (`VERCEL` is set) the app uses the production URL; everywhere else it uses the local one. Preview deployments also accept their own `*.vercel.app` address. The same environment file works on a laptop and on the live site without editing.

---

## 12. Database

PostgreSQL on Neon. All schema changes are Drizzle migrations; constraints and triggers are raw SQL migrations.

| Migration | Contents |
|---|---|
| `0000_init` | Tables, enums, foreign keys, indexes |
| `0001_booking_integrity` | `btree_gist` extension, generated `during tstzrange` column, `bookings_no_overlap` exclusion constraint, CHECK constraints |
| `0002_audit_append_only` | Triggers that block `UPDATE`, `DELETE` and `TRUNCATE` on `audit_logs` |
| `0003_auth_tables` | Better Auth session, account, verification and two-factor tables |

| Table | Purpose |
|---|---|
| `user` | Accounts: role, status, department, encrypted university ID and phone, blind index, club link, flags |
| `account` | Credential records with the Argon2id password hash |
| `session` | Database sessions |
| `verification` | Hashed email one-time codes |
| `two_factor` | Encrypted TOTP secrets and hashed backup codes |
| `clubs` | Clubs for club reps and moderators |
| `rooms` | Rooms with type, building, floor, capacity, features, opening hours, active and demo flags (rooms are deactivated, never deleted) |
| `bookings` | Requests and bookings: room, user, times, `during` range, status, version, decision fields, series id, flags |
| `booking_events` | Status history for every booking |
| `notifications` | In-app notifications |
| `calendar_feeds` | Hashed iCal feed tokens per user |
| `audit_logs` | HMAC-chained, append-only audit trail |
| `security_events` | Security events for the dashboard |
| `system_settings` | Booking policy overrides |

Primary keys are UUIDs from `gen_random_uuid()`. Times are `timestamptz` in UTC.

---

## 13. API reference

Base path `/api/v1`. JSON in and out. Non-GET routes require a same-origin request. Errors look like `{ "error": { "code", "message", "details" } }`.

### Rooms (public)
| Method and path | Notes |
|---|---|
| `GET /rooms?type=&date=&from=&to=&capacity=&building=&features=` | With `from`/`to`, each room has `isFree` |
| `GET /rooms/{roomId}` | Room details |
| `GET /rooms/{roomId}/availability?date=` | Blocks with time, status and generic label only |

### Bookings (signed in)
| Method and path | Notes |
|---|---|
| `POST /availability/check` | `{roomId, start, end, attendees}` → violations, conflicts, earliest allowed start, alternatives |
| `POST /bookings` | Create a request (optional weekly recurrence) → 201; `422 POLICY_VIOLATION`; `409 BOOKING_CONFLICT` |
| `GET /bookings/me?status=upcoming\|pending\|past\|closed&page=` | Own bookings |
| `GET /bookings/{id}` | Owner or staff; others 404 |
| `POST /bookings/{id}/cancel` | `{reason}` |
| `POST /bookings/{id}/reschedule` | `{start, end, roomId?}` |
| `GET /bookings/{id}/ics` | Calendar file |
| `GET /notifications?unread=1` | Own notifications |
| `POST /notifications/read` | `{ids: [...]}` or `{all: true}` |
| `POST /calendar/feed` · `DELETE /calendar/feed` | Create or rotate (URL returned once) · revoke |

### Staff (admin and super admin; 404 to everyone else)
| Method and path | Notes |
|---|---|
| `GET /admin/requests` · `GET /admin/bookings` · `POST /admin/bookings` | Queue, calendar, direct booking |
| `POST /admin/bookings/{id}/approve` | `{version, note?}`; `409 ALREADY_DECIDED` if someone decided first |
| `POST /admin/bookings/{id}/reject` | `{version, reason}` |
| `POST /admin/bookings/{id}/revoke` | `{reason, emergencyConfirmCode?}` |
| `POST /admin/bookings/{id}/reschedule` | `{start, end, roomId?, reason}` |
| `POST /admin/bookings/{id}/advice` | AI slot advisor |
| `POST /admin/series/{seriesId}/approve` · `/reject` | Whole recurring series |
| `GET/POST /admin/rooms` · `PATCH /admin/rooms/{id}` | Rooms |
| `PATCH /admin/users/{id}/club-verification` | Verify a club rep |
| `GET /admin/analytics?range=&format=csv&table=` | Analytics and CSV |
| `GET /admin/audit` | Audit log (admins see their own entries) |

### Super admin only
| Method and path | Notes |
|---|---|
| `GET/POST /admin/users` · `GET/PATCH /admin/users/{id}` | Users and admin creation; cannot demote self or the last super admin |
| `POST /admin/users/{id}/reset-2fa` | Reset a staff authenticator |
| `GET/POST /admin/clubs` · `PATCH /admin/clubs/{id}` | Clubs |
| `POST /admin/audit/verify` | Audit chain verification |
| `GET /admin/security/events` | Security events |
| `GET/PUT /admin/settings` | Booking policy |
| `POST /admin/race-lab/run` · `POST /admin/race-lab/reset` | Race Lab |

### System
| Method and path | Auth | Notes |
|---|---|---|
| `POST /api/cron/pending-digest` | Bearer `CRON_SECRET` | Every 4 hours from GitHub Actions |
| `GET /api/cron/daily` | Bearer `CRON_SECRET` | Daily Vercel cron |
| `POST /api/realtime/auth` | Session | Pusher private channel authorisation |
| `GET /api/cal/{token}.ics` | Secret token | Live calendar feed |
| `GET /api/health` | Public | `{ok, db, time}` |

Authentication is handled by Server Actions that call Better Auth on the server; there is no public `/api/auth` route, so validation, Turnstile, rate limits, lockout, the staff gateway and audit logging cannot be bypassed.

---

## 14. Scheduled jobs

| Job | Schedule | What it does |
|---|---|---|
| Pending digest | Every 4 hours, GitHub Actions (`.github/workflows/pending-digest.yml`), also runnable by hand | Stores expired and completed statuses, then emails each active admin a list of pending requests (urgent first) with links, plus an in-app notification. Skips sending if nothing is pending. |
| Daily housekeeping | 13:00 UTC (7 PM Dhaka), Vercel cron (`vercel.json`) | Stores expired and completed statuses and sends "tomorrow" reminders for approved bookings |

Both endpoints check the Bearer secret in constant time, are idempotent and are audited. Pages already show the correct expired or completed status before the job runs.

---

## 15. Design system

- Calm graphite neutrals with one accent: green `#2F6B4F` in light mode and `#5FB394` in dark mode. Chart colour `#178A55` / `#3AA874`.
- No purple, no gradients, no glow, no emoji in the interface.
- IBM Plex Sans for the interface and IBM Plex Mono for times, codes and figures.
- The room plate (room code styled like a door sign) is the visual signature; the day timeline is the main element of every room and booking screen.
- Status is always icon + word + colour, with a pattern on the timeline.
- Times are shown as "2:00 PM – 4:00 PM (2h)" and dates as "Wed, 3 Dec 2026", in Asia/Dhaka time.
- Forms have labels, inline errors and a disabled submit with the reason shown; password fields have a show/hide button. Loading uses skeletons, not full-page spinners. Every clickable element shows a pointer cursor; disabled controls show "not allowed".
- Light and dark themes, responsive down to mobile.

---

## 16. Setup, environment and deployment

### 16.1 Requirements
Node.js 20.9 or newer and pnpm.

### 16.2 Run locally
```bash
pnpm install
cp .env.example .env.local      # fill in the values
pnpm db:migrate                 # create tables, constraints and triggers
pnpm db:seed                    # 13 rooms, 6 clubs, 8 users, 24 bookings
pnpm dev                        # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Develop, build, run the production build |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Checks |
| `pnpm db:generate` / `pnpm db:migrate` | Drizzle migrations |
| `pnpm db:seed` | Demo data with a valid audit chain |
| `pnpm admin:create <email> "<name>"` | Create a super admin or reset its password and authenticator |
| `pnpm audit:verify` | Verify the audit chain from the command line |

### 16.3 Environment variables
`.env.example`:

```bash
# Database (Neon)
DATABASE_URL=                      # pooled connection, used by the app
DATABASE_URL_UNPOOLED=             # direct connection, used by migrations and scripts

# App URLs (chosen automatically: production on Vercel, local elsewhere)
APP_URL_LOCAL=http://localhost:3000
APP_URL_PRODUCTION=https://room-vault.vercel.app
TZ_APP=Asia/Dhaka

# Encryption and integrity
ENCRYPTION_KEYS={"v1":"<base64 32 bytes>"}
ENCRYPTION_ACTIVE_KEY=v1
BLIND_INDEX_KEY=                   # base64 32 bytes
AUDIT_HMAC_KEY=                    # base64 32 bytes
IP_HMAC_KEY=                       # base64 32 bytes

# Staff access and scheduled jobs
STAFF_GATE_KEY=                    # 16+ letters and digits
CRON_SECRET=                       # 32+ characters

# Authentication
BETTER_AUTH_SECRET=                # 32+ characters

# Email
EMAIL_PROVIDER=gmail
GMAIL_USER=
GMAIL_APP_PASSWORD=                # 16-letter Google app password
EMAIL_FROM=RoomVault <you@gmail.com>

# Cloudflare Turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=

# Upstash Redis
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Pusher Channels
PUSHER_APP_ID=
PUSHER_KEY=
PUSHER_SECRET=
PUSHER_CLUSTER=ap1
NEXT_PUBLIC_PUSHER_KEY=
NEXT_PUBLIC_PUSHER_CLUSTER=ap1

# AI slot advisor (Google AI Studio)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite

# Seed script only (local)
SEED_SUPER_ADMIN_EMAIL=
SEED_SUPER_ADMIN_PASSWORD=
SEED_DEMO_PASSWORD=
```

Generate random secrets with `openssl rand -base64 32` (32-byte keys) or `openssl rand -hex 24` (gate key, cron secret).

### 16.4 External services (all free tiers)

| Service | Used for | Where to get the keys |
|---|---|---|
| Neon | PostgreSQL | console.neon.tech → project → Connect (pooled and direct strings) |
| Vercel | Hosting and daily cron | vercel.com → import the GitHub repository |
| Upstash | Redis for rate limits, lockout, counters | console.upstash.com → Redis database → REST URL and token |
| Gmail | Sending email | Google Account → Security → 2-Step Verification → App passwords |
| Cloudflare Turnstile | Bot protection | dash.cloudflare.com → Turnstile → add widget with hostnames `room-vault.vercel.app` and `localhost` |
| Pusher Channels | Live updates | dashboard.pusher.com → Channels app (cluster `ap1`) → App keys |
| Google AI Studio | Gemini API for the AI advisor | aistudio.google.com → Get API key |
| GitHub | Code, Actions digest, CodeQL, Dependabot | Repository secrets `APP_URL` and `CRON_SECRET` for the digest workflow |

### 16.5 Deploy to Vercel
1. Import the repository in Vercel.
2. Settings → Environment Variables: add every variable from section 16.3 except the three `SEED_` variables.
3. Deploy. `/api/health` returns `{"ok":true,"db":"up",…}` when the database is reachable.
4. GitHub → Settings → Secrets and variables → Actions: add `APP_URL` (the live URL) and `CRON_SECRET` for the 4-hourly digest.
5. Run `pnpm db:migrate` and `pnpm db:seed` once from a local machine against the same database.

---

## 17. Demo accounts and seed data

`pnpm db:seed` creates the demo data. All seeded accounts are already email-verified.

| Role | Email | Password |
|---|---|---|
| Student | `student.ayesha@student.presidency.edu.bd` | `DemoUser@2026` |
| Student | `student.tanvir@student.presidency.edu.bd` | `DemoUser@2026` |
| Club rep (verified, Cyber Security Club) | `rep.cyber@student.presidency.edu.bd` | `DemoUser@2026` |
| Club rep (unverified, Robotics Club) | `rep.robotics@student.presidency.edu.bd` | `DemoUser@2026` |
| Teacher (moderates Computer Club) | `t.karim@pu.edu.bd` | `DemoUser@2026` |
| Admin | `admin.rahim@pu.edu.bd` | `DemoUser@2026` (new password and authenticator on first sign-in) |
| Admin | `admin.nusrat@pu.edu.bd` | `DemoUser@2026` (new password and authenticator on first sign-in) |
| Super admin | `superadmin@pu.edu.bd` | `SuperAdmin@2026` (authenticator on first sign-in) |

Students, club reps and teachers sign in at `/login`. Admins and the super admin sign in only through the staff gateway `/s/<staff-gate-key>`; the gateway address is shared with judges directly and is not published.

**Rooms (12 bookable + 1 hidden demo room):** CR-301, CR-302, CR-401, CR-402, CR-501 (classrooms, 40–80 seats), LAB-1, LAB-2, LAB-NET, LAB-EEE (labs, 30–40 seats), SR-A, SR-B (seminar rooms, 120 and 80 seats), AUD-1 (Mini Auditorium, 200 seats), and RACE-DEMO (hidden, used only by Race Lab).

**Clubs (6):** PU Cyber Security Club, PU Computer Club, PU Robotics Club, PU Debating Club, PU Cultural Club, PU Photography Club.

**Bookings (24):** approved, pending (including short-notice ones), rejected, cancelled, revoked and completed bookings over the coming days, plus a weekly series by the Cyber Security Club, each with its history and audit entries so the audit chain verifies from the start.

---

## 18. Testing and verification

### 18.1 Unit tests (Vitest, `tests/`)

| File | Covers |
|---|---|
| `policy.test.ts` | Lead-time boundaries, horizon, opening hours, capacity, quotas, room types, reschedule and revoke cut-offs, earliest valid start |
| `overlap.test.ts` | Overlap and overlap minutes, including back-to-back, containment and identical intervals |
| `alternatives.test.ts` | Free gaps, lead-time filtering, closest-three ordering |
| `crypto.test.ts` | AES-256-GCM round trip, tampered tag and wrong AAD rejected, key rotation, blind index |
| `audit-chain.test.ts` | Chain verifies; a modified entry is detected at the right position |
| `rbac.test.ts` | Permission map, deny by default, suspended users |
| `export.test.ts` | Google Calendar link, CSV quoting and formula-injection protection |
| `advisor.test.ts` | Campus presence data and ranking of free, allowed times |

`pnpm lint && pnpm typecheck && pnpm test` runs all checks.

### 18.2 Verified against the live database
- The exclusion constraint and CHECK constraints exist; updating `audit_logs` raises the append-only error.
- A 1-hour request two hours ahead and a 13-hour request are refused with the matching rule.
- An overlapping request is refused; another user's booking returns 404.
- A second approval of the same request returns "Already decided"; a student calling a staff action gets 404.
- Cancelling frees the time.
- Race Lab: 20 parallel requests, 1 created, 19 rejected by the database.
- Audit chain verification reports the chain intact.
- Security headers are present; a wrong staff gateway key returns 404 and records `gate_probe`; anonymous calls to staff APIs return 404; a cross-origin POST is refused and records `csrf_blocked`.
- The AI advisor returns only free, allowed times and Gemini-written advice, with the template used when Gemini is unavailable.

### 18.3 Manual demo script
1. Register with a Gmail address → refused. Register with a PU address → code by email → verified.
2. Search rooms → open a room → request a time three days ahead → Pending.
3. Try a 1-hour booking two hours ahead → the rule and earliest valid start are shown.
4. Drag over an existing booking → red overlap with minutes and alternatives.
5. Staff gateway → password → authenticator code → approve the request; the requester's page updates live.
6. Requester cancels a booking from My bookings.
7. Security demo: wrong passwords until lockout (alert email), wrong gateway key (404 and `gate_probe`), Verify integrity, Race Lab, security dashboard.
8. Extensions: AI advisor on a pending request, calendar feed, analytics, Ctrl+K.

---

## 19. Threat model and OWASP mapping

| Threat (STRIDE) | Example | Mitigation |
|---|---|---|
| Spoofing | Credential stuffing, fake student sign-up | Argon2id, breached-password check, Turnstile, rate limits, lockout, PU domain and email OTP, staff authenticator |
| Tampering | Changing a booking status through the API, editing audit logs, role tampering | Server-side authorisation, Zod validation, optimistic locking, append-only HMAC-chained audit log, role allow-list |
| Repudiation | "I never approved that" | Every decision audited with actor, time and hashed IP; chain verification |
| Information disclosure | Database leak, IDOR, user enumeration | AES-256-GCM fields, 404 for foreign resources, generic auth errors, no personal data in public views or AI prompts, HSTS |
| Denial of service | Booking spam, very long bookings, OTP spam | Quotas, 12-hour CHECK, lead times, rate limits, email budget guard |
| Elevation of privilege | Student calls staff API, self-registers as admin | Three-layer role checks, staff created only by super admin, hidden gateway, staff refused on public login, sessions revoked on role change |

| OWASP Top 10 (2021) | Controls |
|---|---|
| A01 Broken Access Control | Hidden gateway, three-layer RBAC, scoped queries and 404s |
| A02 Cryptographic Failures | Argon2id, AES-256-GCM with AAD, HMAC blind index, HSTS, hashed tokens |
| A03 Injection | Zod, parameterised SQL, React and email escaping, CSV formula protection |
| A04 Insecure Design | Policy engine, database constraints, threat model, Race Lab |
| A05 Security Misconfiguration | Security headers, nonce CSP, validated environment, no `X-Powered-By`, generic errors |
| A06 Vulnerable Components | Dependabot, CodeQL, `pnpm audit` in CI, committed lockfile |
| A07 Identification and Authentication Failures | Email OTP, staff TOTP, rate limits, lockout, Turnstile, breached-password check, session controls |
| A08 Software and Data Integrity Failures | HMAC-chained append-only audit log, lockfile, CI |
| A09 Security Logging and Monitoring Failures | Audit log, security event dashboard, alert emails |
| A10 Server-Side Request Forgery | No user-supplied URL is ever fetched |
