"use client";

import { useActionState, useState } from "react";
import { Field, Input, Label, NativeSelect } from "@/components/ui/input";
import { FormMessage, SubmitButton, errProps } from "@/components/auth/form-bits";
import { PasswordMeter } from "@/components/auth/password-meter";
import { Turnstile } from "@/components/auth/turnstile";
import { CLUB_POSITIONS, rolesForEmail, type SelfRole } from "@/lib/validation/auth";
import { registerAction } from "@/server/actions/auth";
import { PasswordInput } from "@/components/ui/password-input";

const ROLE_LABEL: Record<SelfRole, { label: string; hint: string }> = {
  student: { label: "Student", hint: "Book classrooms and labs" },
  club_rep: { label: "Club representative", hint: "Committee member of a PU club; staff confirm your role" },
  teacher: { label: "Teacher", hint: "Faculty, including club moderators" },
};
const positionLabel = (p: string) => p.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function RegisterForm({ clubs }: { clubs: { id: string; name: string }[] }) {
  const [state, action] = useActionState(registerAction, {});
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SelfRole | "">("");
  const [moderator, setModerator] = useState(false);
  const [password, setPassword] = useState("");
  const f = state.fields ?? {};
  const v = state.values ?? {};

  const roles = rolesForEmail(email);
  const activeRole: SelfRole | "" = roles.includes(role as SelfRole) ? role : roles.length === 1 ? roles[0] : "";
  const domainTyped = email.includes("@") && email.split("@")[1].includes(".");

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormMessage error={state.error} />
      <Field id="name" label="Full name" error={f.name}>
        <Input id="name" name="name" autoComplete="name" required defaultValue={v.name} {...errProps("name", f.name)} />
      </Field>
      <Field id="email" label="PU email" error={f.email ?? (domainTyped && !roles.length ? "Use your PU email address" : undefined)}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          {...errProps("email", f.email)}
        />
      </Field>

      {roles.length ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[13px] font-medium">I am a</legend>
          {roles.map((r) => (
            <label
              key={r}
              className="flex cursor-pointer items-start gap-3 rounded-control border border-hairline p-3 transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
            >
              <input type="radio" name="role" value={r} checked={activeRole === r} onChange={() => setRole(r)} className="mt-1 accent-[var(--accent)]" />
              <span>
                <span className="block text-sm font-medium">{ROLE_LABEL[r].label}</span>
                <span className="block text-[13px] text-fg-2">{ROLE_LABEL[r].hint}</span>
              </span>
            </label>
          ))}
          {f.role ? <p className="text-xs text-rejected">{f.role}</p> : null}
        </fieldset>
      ) : null}

      {activeRole === "club_rep" || (activeRole === "teacher" && moderator) ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="clubId" label={activeRole === "teacher" ? "Club you moderate" : "Club"} error={f.clubId}>
            <NativeSelect id="clubId" name="clubId" defaultValue={v.clubId ?? ""} {...errProps("clubId", f.clubId)}>
              <option value="" disabled>
                Choose a club
              </option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {activeRole === "club_rep" ? (
            <Field id="clubPosition" label="Position" error={f.clubPosition}>
              <NativeSelect id="clubPosition" name="clubPosition" defaultValue={v.clubPosition ?? ""}>
                <option value="" disabled>
                  Choose a position
                </option>
                {CLUB_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {positionLabel(p)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
        </div>
      ) : null}

      {activeRole === "teacher" ? (
        <>
          <Field id="designation" label="Designation" hint="For example Lecturer or Assistant Professor" error={f.designation}>
            <Input id="designation" name="designation" defaultValue={v.designation} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isClubModerator" checked={moderator} onChange={(e) => setModerator(e.target.checked)} className="accent-[var(--accent)]" />
            I moderate a club
          </label>
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="department" label="Department" hint="For example CSE" error={f.department}>
          <Input id="department" name="department" required defaultValue={v.department} {...errProps("department", f.department)} />
        </Field>
        <Field id="universityId" label="University ID" hint="Encrypted before it is stored" error={f.universityId}>
          <Input id="universityId" name="universityId" required defaultValue={v.universityId} className="font-mono" {...errProps("universityId", f.universityId)} />
        </Field>
      </div>
      <Field id="phone" label="Phone (optional)" error={f.phone}>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} {...errProps("phone", f.phone)} />
      </Field>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...errProps("password", f.password)}
        />
        {f.password ? (
          <p id="password-error" className="text-xs text-rejected">
            {f.password}
          </p>
        ) : (
          <PasswordMeter password={password} />
        )}
      </div>
      <Field id="confirmPassword" label="Confirm password" error={f.confirmPassword}>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required {...errProps("confirmPassword", f.confirmPassword)} />
      </Field>

      <Turnstile />
      <SubmitButton className="w-full">Create account</SubmitButton>
    </form>
  );
}
