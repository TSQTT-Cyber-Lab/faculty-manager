import { isAdmin } from "@/lib/auth";
import { pool, query } from "@/lib/db";
import { ApiError, guard, id, num, readJson, route, str } from "@/lib/http";

const ROLES = ["MAIN", "CORRESPONDING", "MEMBER"];

function parseAuthors(value: unknown) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new ApiError(400, "Cần khai báo từ 1 đến 30 tác giả.");
  }
  const authors = value.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    if (typeof item.role !== "string" || !ROLES.includes(item.role)) throw new ApiError(400, "Vai trò tác giả không hợp lệ.");
    return {
      lecturerId: id(item.lecturerId, "Giảng viên"),
      role: item.role,
      percent: num(item.percent, "Tỷ lệ đóng góp", 0, 100),
    };
  });
  if (new Set(authors.map((a) => a.lecturerId)).size !== authors.length) {
    throw new ApiError(400, "Một giảng viên không được khai báo hai lần.");
  }
  if (Math.abs(authors.reduce((sum, a) => sum + a.percent, 0) - 100) > 0.01) {
    throw new ApiError(400, "Tổng tỷ lệ đóng góp phải bằng 100%.");
  }
  return authors;
}

export const POST = route(async (request: Request) => {
  const user = await guard(request, { roles: ["super_admin", "admin", "faculty"] });
  const body = await readJson(request);
  const authors = parseAuthors(body.authors);
  const admin = isAdmin(user.role);
  // Lecturers can only declare works they co-author; administrators' entries need no approval.
  if (!admin && !authors.some((a) => a.lecturerId === user.lecturerId)) {
    throw new ApiError(403, "Bạn chỉ có thể kê khai công trình có tên mình trong danh sách tác giả.");
  }

  const rows = await query<{ id: number }>(
    `insert into research_works (semester_id, title, category, base_hours, status, authors, created_by)
     select s.id, $2, $3, $4, $5, $6::jsonb, $7 from semesters s where s.name = $1
     returning id`,
    [
      str(body.semester, "Học kỳ", 100),
      str(body.title, "Tên công trình", 500),
      str(body.category, "Loại công trình", 200),
      num(body.baseHours, "Giờ quy đổi", 0, 5000),
      admin ? "APPROVED" : "PENDING",
      JSON.stringify(authors),
      user.id,
    ]
  );
  if (!rows[0]) throw new ApiError(404, "Không tìm thấy học kỳ.");
  return Response.json({ id: rows[0].id }, { status: 201 });
});

export const PATCH = route(async (request: Request) => {
  await guard(request, { adminOnly: true });
  const workId = id(new URL(request.url).searchParams.get("id"), "Mã công trình");
  const result = await pool.query("update research_works set status = 'APPROVED' where id = $1", [workId]);
  if (!result.rowCount) throw new ApiError(404, "Không tìm thấy công trình.");
  return Response.json({ ok: true });
});

export const DELETE = route(async (request: Request) => {
  const user = await guard(request, { roles: ["super_admin", "admin", "faculty"] });
  const workId = id(new URL(request.url).searchParams.get("id"), "Mã công trình");
  // Lecturers may withdraw only their own works that are still pending.
  const result = await pool.query(
    `delete from research_works
      where id = $1 and ($2 or (status = 'PENDING' and created_by = $3))`,
    [workId, isAdmin(user.role), user.id]
  );
  if (!result.rowCount) throw new ApiError(404, "Không tìm thấy công trình hoặc bạn không có quyền xóa.");
  return Response.json({ deleted: true });
});
