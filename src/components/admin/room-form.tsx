"use client";

import { useActionState } from "react";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { FEATURE_LABEL, ROOM_FEATURES } from "@/lib/validation/booking";
import { saveRoomAction, type AdminState } from "@/server/actions/admin";

type Room = {
  id: string;
  code: string;
  name: string;
  type: string;
  building: string;
  floor: number | null;
  capacity: number;
  features: string[];
  pcCount: number | null;
  openTime: string;
  closeTime: string;
  description: string | null;
  isActive: boolean;
};

export function RoomForm({ room }: { room?: Room }) {
  const [state, action] = useActionState<AdminState, FormData>(saveRoomAction, {});
  const f = state.fields ?? {};
  const v = state.values ?? {};
  const val = (k: keyof Room) => v[k] ?? (room ? String(room[k] ?? "") : "");
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      {room ? <input type="hidden" name="roomId" value={room.id} /> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="code" label="Room code" hint="Shown on the door plate, e.g. CR-401" error={f.code}>
          <Input id="code" name="code" defaultValue={val("code")} className="font-mono uppercase" {...errProps("code", f.code)} />
        </Field>
        <Field id="name" label="Name" error={f.name}>
          <Input id="name" name="name" defaultValue={val("name")} {...errProps("name", f.name)} />
        </Field>
        <Field id="type" label="Type" error={f.type}>
          <NativeSelect id="type" name="type" defaultValue={val("type") || "classroom"}>
            <option value="classroom">Classroom</option>
            <option value="lab">Lab</option>
            <option value="seminar_room">Seminar room</option>
          </NativeSelect>
        </Field>
        <Field id="capacity" label="Seats" error={f.capacity}>
          <Input id="capacity" name="capacity" type="number" min={1} defaultValue={val("capacity")} className="font-mono" {...errProps("capacity", f.capacity)} />
        </Field>
        <Field id="building" label="Building" error={f.building}>
          <Input id="building" name="building" defaultValue={val("building") || "Main"} {...errProps("building", f.building)} />
        </Field>
        <Field id="floor" label="Floor (optional)" error={f.floor}>
          <Input id="floor" name="floor" type="number" defaultValue={val("floor")} className="font-mono" />
        </Field>
        <Field id="openTime" label="Opens" error={f.openTime}>
          <Input id="openTime" name="openTime" type="time" step={900} defaultValue={(val("openTime") || "07:00").slice(0, 5)} className="font-mono" />
        </Field>
        <Field id="closeTime" label="Closes" error={f.closeTime}>
          <Input id="closeTime" name="closeTime" type="time" step={900} defaultValue={(val("closeTime") || "22:00").slice(0, 5)} className="font-mono" {...errProps("closeTime", f.closeTime)} />
        </Field>
        <Field id="pcCount" label="PCs (labs, optional)" error={f.pcCount}>
          <Input id="pcCount" name="pcCount" type="number" min={0} defaultValue={val("pcCount")} className="font-mono" />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium">Features</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {ROOM_FEATURES.map((ft) => (
            <label key={ft} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="features" value={ft} defaultChecked={room?.features.includes(ft)} className="accent-[var(--accent)]" />
              {FEATURE_LABEL[ft]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field id="description" label="Notes (optional)">
        <Textarea id="description" name="description" maxLength={500} defaultValue={val("description")} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={room ? room.isActive : true} className="accent-[var(--accent)]" />
        Bookable (untick to deactivate; rooms are never deleted so history stays intact)
      </label>
      <SubmitButton className="self-start">{room ? "Save room" : "Add room"}</SubmitButton>
    </form>
  );
}
