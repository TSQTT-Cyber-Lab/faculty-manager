import { assignableRoles, canManage, type Role } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { ApiError, guard, id, readJson, route, str } from "@/lib/http";
import { hashPassword } from "@/lib/password";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Update name, role, linked lecturer, active flag, or reset password. Only for accounts below the actor's rank. */
export const PATCH = route(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const actor = await guard(request, { adminOnly: true });
  const userId = (await params).id;
  if (!UUID.test(userId)) throw new ApiError(400, "Mã tài khoản không hợp lệ.");
  const body = await readJson(request);

  await transaction(async (client) => {
    const target = (
      await client.query<{ role: Role; lecturer_id: number | null }>(
        "select role, lecturer_id from users where id = $1 for update",
        [userId]
      )
    ).rows[0];
    if (!target) throw new ApiError(404, "Không tìm thấy tài khoản.");
    if (!canManage(actor.role, target.role)) {
      throw new ApiError(403, "Bạn chỉ được quản lý tài khoản có cấp thấp hơn mình.");
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    const set = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };

    if (body.fullName !== undefined) set("full_name", str(body.fullName, "Họ tên", 200));
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") throw new ApiError(400, "Trạng thái không hợp lệ.");
      set("is_active", body.isActive);
    }
    if (body.password !== undefined) {
      const password = str(body.password, "Mật khẩu", 200);
      if (password.length < 8) throw new ApiError(400, "Mật khẩu cần có ít nhất 8 ký tự.");
      set("password_hash", await hashPassword(password));
      set("must_change_password", true);
    }
    if (body.role !== undefined) {
      const role = body.role as Role;
      if (!assignableRoles(actor.role).includes(role)) {
        throw new ApiError(403, "Bạn không có quyền gán vai trò này.");
      }
      set("role", role);
      const needsLecturer = role === "advisor" || role === "faculty";
      const lecturerId = needsLecturer ? id(body.lecturerId ?? target.lecturer_id, "Giảng viên liên kết") : null;
      set("lecturer_id", lecturerId);
    }
    if (sets.length === 0) throw new ApiError(400, "Không có thay đổi nào.");

    values.push(userId);
    await client.query(`update users set ${sets.join(", ")} where id = $${values.length}`, values);
    // A password reset or deactivation must end the user's existing sessions.
    if (body.password !== undefined || body.isActive === false) {
      await client.query("delete from sessions where user_id = $1", [userId]);
    }
  });
  return Response.json({ ok: true });
});
