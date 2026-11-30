import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { PageHeader, RoleBadge } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";
import { searchUsers } from "@/server/services/user-admin.service";
import type { Role } from "@/lib/rbac/permissions";

export const metadata: Metadata = { title: "Users" };
const ROLES: Role[] = ["student", "club_rep", "teacher", "admin", "super_admin"];

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const u = await requireStaff({ superOnly: true, path: "/admin/users" });
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const role = ROLES.find((r) => r === one("role"));
  const status = one("status") === "active" || one("status") === "suspended" ? (one("status") as "active" | "suspended") : undefined;
  const verified = one("verified") === "false" ? false : one("verified") === "true" ? true : undefined;
  const q = one("q")?.slice(0, 100);
  const users = await searchUsers(u, { q, role, status, verified });

  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <Button asChild>
            <Link href="/admin/users/new">
              <Plus aria-hidden />
              Add admin
            </Link>
          </Button>
        }
      />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <Input name="q" defaultValue={q} placeholder="Name or email" className="w-64" aria-label="Search users" />
        <NativeSelect name="role" defaultValue={role ?? ""} className="w-40" aria-label="Role">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r.replace("_", " ")}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="status" defaultValue={status ?? ""} className="w-36" aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </NativeSelect>
        <NativeSelect name="verified" defaultValue={one("verified") ?? ""} className="w-44" aria-label="Club verification">
          <option value="">Any verification</option>
          <option value="false">Club role unverified</option>
          <option value="true">Club role verified</option>
        </NativeSelect>
        <Button type="submit" variant="secondary">
          <Search aria-hidden />
          Search
        </Button>
      </form>
      <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-raised text-fg-2">
            <tr>
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-4 py-2.5 font-medium">Role</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">2FA</th>
              <th className="px-4 py-2.5 font-medium">Last sign-in</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {users.map((x) => (
              <tr key={x.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/users/${x.id}`} className="text-sm underline-offset-4 hover:underline">
                    {x.name}
                  </Link>
                  <p className="text-xs text-fg-3">{x.email}</p>
                </td>
                <td className="px-4 py-3">
                  <RoleBadge role={x.role} unverified={x.role === "club_rep" && !x.clubVerified} />
                  {x.clubName ? <p className="mt-1 text-xs text-fg-3">{x.clubName}</p> : null}
                </td>
                <td className={x.status === "suspended" ? "px-4 py-3 text-rejected" : "px-4 py-3"}>{x.status === "suspended" ? "Suspended" : "Active"}</td>
                <td className="px-4 py-3">{x.twoFactorEnabled ? "On" : "Off"}</td>
                <td className="px-4 py-3 font-mono text-xs">{x.lastLoginAt ? formatDate(x.lastLoginAt) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
