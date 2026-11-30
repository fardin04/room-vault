import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";
import { requireUser } from "@/server/auth/session";
import { listSessions } from "@/server/services/account.service";
import { DisableTwoFactorForm, SessionList } from "./security-forms";

export const metadata: Metadata = { title: "Security" };

export default async function SecuritySettingsPage({ searchParams }: PageProps<"/settings/security">) {
  const u = await requireUser("/settings/security");
  const sessions = await listSessions(u);
  const sp = await searchParams;
  return (
    <div className="flex flex-col gap-12">
      <section>
        <h2 className="text-base font-medium">Password</h2>
        <p className="mt-1 text-[13px] text-fg-2">Changing it signs out your other devices</p>
        <div className="mt-4">
          <ChangePasswordForm />
        </div>
      </section>

      <section>
        <h2 className="text-base font-medium">Two-step sign-in</h2>
        {u.twoFactorEnabled ? (
          <>
            <p className="mt-2 flex items-center gap-2 text-sm text-approved">
              <CheckCircle2 className="size-4" aria-hidden />
              On. You enter a code from your authenticator app after your password
              {sp["2fa"] === "on" ? " (just turned on)" : ""}
            </p>
            <div className="mt-4">
              <DisableTwoFactorForm />
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-[13px] text-fg-2">Optional. Adds a code from an authenticator app after your password</p>
            <div className="mt-4">
              <TwoFactorSetup />
            </div>
          </>
        )}
      </section>

      <section>
        <h2 className="text-base font-medium">Where you are signed in</h2>
        <div className="mt-4">
          <SessionList sessions={sessions.map((s) => ({ ...s, updatedAt: s.updatedAt.toISOString() }))} />
        </div>
      </section>
    </div>
  );
}
