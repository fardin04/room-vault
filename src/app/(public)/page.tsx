import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DayTimeline, type TimelineRow } from "@/components/booking/day-timeline";

// shortcut: static example day; replaced by live availability for today in Phase 3.
const EXAMPLE_ROWS: TimelineRow[] = [
  {
    id: "cr-401",
    code: "CR-401",
    blocks: [
      { start: 9 * 60, end: 10 * 60 + 30, status: "approved", label: "Class" },
      { start: 14 * 60, end: 16 * 60, status: "approved", label: "Club event" },
    ],
  },
  {
    id: "lab-1",
    code: "LAB-1",
    blocks: [
      { start: 8 * 60, end: 11 * 60, status: "approved", label: "Lab session" },
      { start: 15 * 60, end: 16 * 60 + 30, status: "pending" },
    ],
  },
  {
    id: "sr-a",
    code: "SR-A",
    blocks: [{ start: 10 * 60, end: 13 * 60, status: "approved", label: "Seminar" }],
  },
  {
    id: "cr-302",
    code: "CR-302",
    blocks: [
      { start: 11 * 60, end: 12 * 60, status: "pending" },
      { start: 17 * 60, end: 19 * 60, status: "approved", label: "Workshop" },
    ],
  },
  { id: "lab-net", code: "LAB-NET", blocks: [{ start: 13 * 60, end: 15 * 60, status: "approved", label: "Lab session" }] },
];

const STEPS = [
  "Find a room by type, size, date and time. Booked and pending times are shown on each room's day",
  "Request a time. Short bookings need 4 hours' notice, longer ones up to 7 days, and the form tells you the earliest valid start",
  "Staff approve or reject with a reason. You get an email and the booking appears in My bookings",
];

const PROTECTIONS = [
  "Only PU email addresses can register, verified with a one-time code",
  "Passwords are hashed with Argon2id; university IDs and phone numbers are encrypted with AES-256-GCM",
  "Staff sign in with a password and an authenticator code",
  "Two bookings can never overlap: the database refuses the second one, even when both arrive at once",
  "Every approval, rejection and change is written to a tamper-evident audit log",
];

export default function LandingPage() {
  return (
    <>
      <section className="mx-auto grid max-w-[1440px] items-center gap-12 px-4 py-16 lg:grid-cols-12 lg:px-8 lg:py-24">
        <div className="min-w-0 lg:col-span-5">
          <h1 className="text-4xl font-medium leading-10 tracking-[-0.02em] lg:text-[56px] lg:leading-[60px] lg:tracking-[-0.03em]">
            Book a classroom, lab or seminar room at PU
          </h1>
          <p className="mt-6 max-w-[36rem] text-lg leading-7 text-fg-2">
            See which rooms are free, request a time, and get a staff decision. Double bookings are blocked by the
            database
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild size="lg">
              <Link href="/rooms">
                Find a room
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Link href="/login" className="text-sm text-fg-2 underline-offset-4 transition-colors hover:text-fg hover:underline">
              Sign in
            </Link>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <div className="rounded-panel border border-hairline bg-bg-deep p-4 sm:p-6">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <p className="text-sm font-medium">Wed, 3 Dec 2026</p>
              <p className="font-mono text-xs text-fg-3">Example day · 5 rooms</p>
            </div>
            <DayTimeline rows={EXAMPLE_ROWS} now={12 * 60 + 40} />
          </div>
        </div>
      </section>

      <section className="border-t border-hairline">
        <div className="mx-auto grid max-w-[1440px] gap-12 px-4 py-16 lg:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-lg font-medium">How booking works</h2>
            <ol className="mt-6 flex flex-col gap-4">
              {STEPS.map((step, i) => (
                <li key={i} className="flex gap-4">
                  <span className="font-mono text-sm text-fg-3">{i + 1}</span>
                  <span className="text-sm text-fg-2">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="text-lg font-medium">How your data is protected</h2>
            <ul className="mt-6 flex flex-col gap-3">
              {PROTECTIONS.map((p) => (
                <li key={p} className="border-l border-hairline-strong pl-4 text-sm text-fg-2">
                  {p}
                </li>
              ))}
            </ul>
            <Link href="/security" className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline">
              Read the details
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
