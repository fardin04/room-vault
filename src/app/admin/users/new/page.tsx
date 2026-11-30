import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { CreateAdminForm } from "@/components/admin/user-tools";
import { requireStaff } from "@/server/auth/session";

export const metadata: Metadata = { title: "Add admin" };

export default async function NewAdminPage() {
  await requireStaff({ superOnly: true, path: "/admin/users/new" });
  return (
    <>
      <Link href="/admin/users" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Users
      </Link>
      <PageHeader title="Add admin" description="Staff accounts are never self-registered." />
      <CreateAdminForm />
    </>
  );
}
