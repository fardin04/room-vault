import "server-only";
import { NotFoundError } from "@/server/errors";
import { roomRepo, type RoomRow } from "@/server/db/repos/room.repo";
import { bookingRepo } from "@/server/db/repos/booking.repo";
import { dhakaDateKey, dhakaToUtc, timeToMinutes } from "@/lib/time";
import { overlaps } from "@/lib/booking/overlap";
import { PURPOSE_LABEL, type RoomSearch } from "@/lib/validation/booking";

/** Public block on a room's day: time, status and a generic purpose label only (SECURITY.md S18). */
export type DayBlock = { start: string; end: string; status: "pending" | "approved"; label: string };
export type PublicRoom = Pick<RoomRow, "id" | "code" | "name" | "type" | "building" | "floor" | "capacity" | "features" | "pcCount" | "openTime" | "closeTime" | "description">;

const toPublic = (r: RoomRow): PublicRoom => ({
  id: r.id,
  code: r.code,
  name: r.name,
  type: r.type,
  building: r.building,
  floor: r.floor,
  capacity: r.capacity,
  features: r.features,
  pcCount: r.pcCount,
  openTime: r.openTime,
  closeTime: r.closeTime,
  description: r.description,
});

export const dayWindow = (dateKey: string) => ({ from: dhakaToUtc(dateKey, 0), to: dhakaToUtc(dateKey, 24 * 60) });
export const todayKey = () => dhakaDateKey(new Date());

async function blocksByRoom(roomIds: string[], dateKey: string) {
  const { from, to } = dayWindow(dateKey);
  const rows = await bookingRepo.blocks(roomIds, from, to);
  const map = new Map<string, DayBlock[]>();
  for (const b of rows) {
    const list = map.get(b.roomId) ?? [];
    list.push({ start: b.startAt.toISOString(), end: b.endAt.toISOString(), status: b.status as DayBlock["status"], label: PURPOSE_LABEL[b.purpose] });
    map.set(b.roomId, list);
  }
  return map;
}

/** Room search with each room's blocks for the chosen day and, when a time range is given, whether it is free. */
export async function searchRooms(f: RoomSearch) {
  const dateKey = f.date ?? todayKey();
  const list = await roomRepo.search({ type: f.type, capacity: f.capacity, building: f.building, features: f.features });
  const blocks = await blocksByRoom(
    list.map((r) => r.id),
    dateKey,
  );
  const range =
    f.from && f.to && timeToMinutes(f.to) > timeToMinutes(f.from)
      ? { start: dhakaToUtc(dateKey, timeToMinutes(f.from)), end: dhakaToUtc(dateKey, timeToMinutes(f.to)) }
      : null;
  const rooms = list.map((r) => {
    const b = blocks.get(r.id) ?? [];
    const inHours =
      range && timeToMinutes(f.from!) >= timeToMinutes(r.openTime) && timeToMinutes(f.to!) <= timeToMinutes(r.closeTime);
    const isFree = range ? Boolean(inHours) && !b.some((x) => overlaps(range, { start: new Date(x.start), end: new Date(x.end) })) : null;
    return { ...toPublic(r), blocks: b, isFree };
  });
  return { dateKey, rooms: range ? [...rooms].sort((a, b) => Number(b.isFree) - Number(a.isFree)) : rooms };
}

/** One room and its active blocks for a Dhaka day. Inactive and demo rooms look like missing rooms. */
export async function getRoomDay(roomId: string, dateKey: string) {
  const room = await roomRepo.getActive(roomId);
  if (!room) throw new NotFoundError();
  const blocks = (await blocksByRoom([room.id], dateKey)).get(room.id) ?? [];
  return { room: toPublic(room), dateKey, blocks };
}
