import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : "";
  return (
    <AuthCard title="Choose a new password" description="Enter the code from your email and a new password. Other devices will be signed out">
      <ResetForm email={email} />
    </AuthCard>
  );
}
