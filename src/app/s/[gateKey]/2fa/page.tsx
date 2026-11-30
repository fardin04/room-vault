import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { SecondFactorForm } from "@/components/auth/second-factor-form";
import { TwoFactorSetup } from "@/components/auth/two-factor-setup";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Logo } from "@/components/layout/logo";
import { getSession } from "@/server/auth/session";
import { isStaffRole } from "@/lib/rbac/permissions";
import { checkGatePage } from "@/server/services/auth.service";
import { requestMeta } from "@/server/security/request";
import { staffSecondFactorAction } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Staff verification", robots: { index: false, follow: false } };

/**
 * After the staff password step:
 * - 2FA already on → enter the code (no session yet, Better Auth holds a pending 2FA cookie)
 * - first sign-in → set up the authenticator (mandatory), then replace the temporary password
 */
export default async function StaffTwoFactorPage({ params }: PageProps<"/s/[gateKey]/2fa">) {
  const { gateKey } = await params;
  if (!(await checkGatePage(gateKey, (await requestMeta()).ip))) notFound();
  const u = await getSession();
  if (u && !isStaffRole(u.role)) notFound();

  let body: React.ReactNode;
  let title: string;
  let description: string;
  if (!u) {
    title = "Enter your code";
    description = "Open your authenticator app and enter the 6-digit code for RoomVault, or use a backup code";
    body = <SecondFactorForm action={staffSecondFactorAction} hidden={{ gateKey }} />;
  } else if (!u.twoFactorEnabled) {
    title = "Set up your authenticator";
    description = "Staff accounts need an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or 2FAS)";
    body = <TwoFactorSetup returnTo={`/s/${gateKey}/2fa`} />;
  } else if (u.mustChangePassword) {
    title = "Choose your own password";
    description = "Replace the temporary password you were given. Other devices will be signed out";
    body = <ChangePasswordForm returnTo="/admin" />;
  } else {
    redirect("/admin");
  }

  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-16">
      <Logo />
      <div className="mt-12 flex w-full justify-center">
        <AuthCard title={title} description={description} wide>
          {body}
        </AuthCard>
      </div>
    </div>
  );
}
