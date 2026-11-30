// Google Calendar "add event" template link (no API key). Dates as YYYYMMDDTHHmmssZ in UTC.
const stamp = (d: Date | string) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function googleCalendarUrl(b: { title: string; code: string; start: Date | string; end: Date | string; location: string; link: string }) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: b.title,
    dates: `${stamp(b.start)}/${stamp(b.end)}`,
    details: `RoomVault booking ${b.code}\n${b.link}`,
    location: b.location,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
