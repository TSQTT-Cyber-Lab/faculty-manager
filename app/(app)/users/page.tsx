import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { assignableRoles, canManage, getCurrentUser, isAdmin, ROLE_LABEL, type Role } from "@/lib/auth";
import { query } from "@/lib/db";
import { UsersBoard, type UserRow } from "./UsersBoard";

export default async function UsersPage() {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (!isAdmin(actor.role)) redirect("/");

  const [users, lecturers] = await Promise.all([
    query<Omit<UserRow, "manageable"> & { role: Role }>(
      `select u.id, u.username, u.full_name as "fullName", u.role, u.lecturer_id as "lecturerId",
              l.name as "lecturerName", u.is_active as "isActive", u.created_at::text as "createdAt"
         from users u left join lecturers l on l.id = u.lecturer_id
        order by case u.role when 'super_admin' then 0 when 'admin' then 1 else 2 end, u.username`
    ),
    query<{ id: number; name: string }>("select id, name from lecturers order by code"),
  ]);

  return (
    <>
      <PageHeader
        title="Quản lý tài khoản"
        subtitle="Phân cấp: Quản trị hệ thống → Quản trị khoa → Cố vấn / Giảng viên. Mỗi cấp chỉ quản lý cấp thấp hơn."
      />
      <UsersBoard
        users={users.map((u) => ({ ...u, manageable: canManage(actor.role, u.role) && u.id !== actor.id }))}
        lecturers={lecturers}
        roles={assignableRoles(actor.role).map((value) => ({ value, label: ROLE_LABEL[value] }))}
        labels={ROLE_LABEL}
      />
    </>
  );
}
