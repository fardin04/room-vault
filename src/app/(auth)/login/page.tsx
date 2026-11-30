import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const notice =
    sp.reset === "1" ? "Password changed. Sign in with your new password." : sp.suspended === "1" ? "This account is suspended." : undefined;
  return (
    <AuthCard
      title="Sign in"
      description="Use your PU email address"
      footer={
        <>
          New to RoomVault?{" "}
          <Link href="/register" className="text-accent underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={next} notice={notice} />
    </AuthCard>
  );
}
