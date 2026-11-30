import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { Logo } from "@/components/layout/logo";
import { checkGatePage } from "@/server/services/auth.service";
import { requestMeta } from "@/server/security/request";
import { StaffLoginForm } from "./staff-login-form";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

// Hidden staff gateway (SECURITY.md S5). A wrong key looks exactly like any missing page.
export default async function StaffGatePage({ params }: PageProps<"/s/[gateKey]">) {
  const { gateKey } = await params;
  if (!(await checkGatePage(gateKey, (await requestMeta()).ip))) notFound();
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-16">
      <Logo />
      <div className="mt-12 flex w-full justify-center">
        <AuthCard title="Staff sign in" description="Password, then the code from your authenticator app">
          <StaffLoginForm gateKey={gateKey} />
        </AuthCard>
      </div>
    </div>
  );
}
