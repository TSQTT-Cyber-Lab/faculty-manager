import { assignableRoles, type Role } from "@/lib/auth";
import { query } from "@/lib/db";
import { ApiError, guard, id, readJson, route, str } from "@/lib/http";
import { hashPassword } from "@/lib/password";

export const POST = route(async (request: Request) => {
  const actor = await guard(request, { adminOnly: true });
  const body = await readJson(request);
  const role = body.role as Role;
  // Hierarchy: only roles strictly below the actor's own may be created.
  if (!assignableRoles(actor.role).includes(role)) {
    throw new ApiError(403, "Bạn không có quyền tạo tài khoản với vai trò này.");
  }
  const password = str(body.password, "Mật khẩu", 200);
  if (password.length < 8) throw new ApiError(400, "Mật khẩu cần có ít nhất 8 ký tự.");
  const username = str(body.username, "Tên đăng nhập", 50);
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(username)) {
    throw new ApiError(400, "Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch ngang hoặc gạch dưới (3-50 ký tự).");
  }
  const lecturerId = role === "advisor" || role === "faculty" ? id(body.lecturerId, "Giảng viên liên kết") : null;

  const rows = await query<{ id: string }>(
    `insert into users (username, full_name, password_hash, role, lecturer_id, must_change_password, created_by)
     values ($1, $2, $3, $4, $5, true, $6) returning id`,
    [username, str(body.fullName, "Họ tên", 200), await hashPassword(password), role, lecturerId, actor.id]
  );
  return Response.json({ id: rows[0].id }, { status: 201 });
});
