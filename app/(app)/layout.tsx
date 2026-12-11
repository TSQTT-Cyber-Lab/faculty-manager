import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { PageHeader } from "@/components/ui";
import { getCurrentUser, isAdmin, ROLE_LABEL } from "@/lib/auth";
import { query } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const semesters = (await query<{ name: string }>("select name from semesters order by id")).map((s) => s.name);
  return (
    <AppShell
      user={{ fullName: user.fullName, roleLabel: ROLE_LABEL[user.role], isAdmin: isAdmin(user.role) }}
      semesters={user.mustChangePassword ? [] : semesters}
    >
      {user.mustChangePassword ? (
        <>
          <PageHeader title="Đặt mật khẩu mới" subtitle="Bảo vệ tài khoản trước khi sử dụng hệ thống." />
          <ChangePasswordForm forced />
        </>
      ) : (
        children
      )}
    </AppShell>
  );
}
