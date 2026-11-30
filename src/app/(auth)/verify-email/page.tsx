import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : "";
  return (
    <AuthCard
      title="Check your email"
      description={
        <>
          We sent a 6-digit code to <span className="font-medium text-fg">{email || "your PU email"}</span>. It expires in 10 minutes
        </>
      }
    >
      <VerifyForm email={email} />
    </AuthCard>
  );
}
