import { isAdmin } from "@/lib/auth";
import { pool } from "@/lib/db";
import { ApiError, guard, id, readJson, route, str } from "@/lib/http";

export const POST = route(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await guard(request, { roles: ["super_admin", "admin", "advisor"] });
  const classId = id(Number((await params).id), "Mã lớp");
  const body = str((await readJson(request)).text, "Ghi chú", 2000);

  // Advisors may annotate only the classes they advise.
  const result = await pool.query(
    `insert into class_notes (class_id, body, created_by)
     select c.id, $2, $3 from admin_classes c
      where c.id = $1 and ($4 or c.advisor_id = $5)`,
    [classId, body, user.id, isAdmin(user.role), user.lecturerId ?? -1]
  );
  if (!result.rowCount) throw new ApiError(404, "Không tìm thấy lớp hoặc bạn không phải cố vấn của lớp này.");
  return Response.json({ ok: true }, { status: 201 });
});
