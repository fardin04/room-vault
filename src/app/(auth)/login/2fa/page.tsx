import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { SecondFactorForm } from "@/components/auth/second-factor-form";
import { loginSecondFactorAction } from "@/server/actions/auth";

export const metadata: Metadata = { title: "Two-step sign-in" };

export default async function LoginTwoFactorPage({ searchParams }: PageProps<"/login/2fa">) {
  const sp = await searchParams;
  return (
    <AuthCard title="Two-step sign-in" description="Enter the 6-digit code from your authenticator app, or one of your backup codes">
      <SecondFactorForm action={loginSecondFactorAction} hidden={{ next: typeof sp.next === "string" ? sp.next : "/dashboard" }} />
    </AuthCard>
  );
}
