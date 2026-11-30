import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { listClubs } from "@/server/services/auth.service";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  const clubs = await listClubs();
  return (
    <div className="grid w-full max-w-[880px] gap-12 lg:grid-cols-[480px_1fr]">
      <AuthCard
        wide
        title="Create your account"
        description="For Presidency University students and teachers"
        footer={
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-accent underline-offset-4 hover:underline">
              Sign in
            </Link>
          </>
        }
      >
        <RegisterForm clubs={clubs} />
      </AuthCard>
      <aside className="hidden pt-[88px] lg:block">
        <h2 className="text-sm font-medium">Why a PU email</h2>
        <ul className="mt-3 flex flex-col gap-3 text-[13px] text-fg-2">
          <li className="border-l border-hairline-strong pl-3">
            Rooms are university property, so only @student.presidency.edu.bd and @pu.edu.bd addresses can register
          </li>
          <li className="border-l border-hairline-strong pl-3">We send a 6-digit code to confirm the address is yours</li>
          <li className="border-l border-hairline-strong pl-3">
            Your university ID and phone number are encrypted before they are stored, and other users never see them
          </li>
          <li className="border-l border-hairline-strong pl-3">Club representatives are confirmed by staff before their club role shows as verified</li>
        </ul>
      </aside>
    </div>
  );
}
