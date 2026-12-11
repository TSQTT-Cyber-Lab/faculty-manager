import { KINDS, type FieldDef, type KindDef } from "@/lib/catalog";
import type { PoolClient } from "pg";
import { pool, transaction } from "@/lib/db";
import { ApiError, guard, id, num, readJson, route, str } from "@/lib/http";

type Ctx = { params: Promise<{ kind: string }> };

async function kindOf({ params }: Ctx): Promise<KindDef> {
  const kind = (await params).kind;
  if (!Object.hasOwn(KINDS, kind)) throw new ApiError(404, "Danh mục không tồn tại.");
  return KINDS[kind as keyof typeof KINDS];
}

function parse(field: FieldDef, value: unknown) {
  switch (field.type) {
    case "text":
      return str(value, field.label, 200);
    case "number":
      return num(value, field.label, field.min ?? 0, field.max);
    case "lecturer":
      return id(value, field.label);
    case "checkbox":
      if (typeof value !== "boolean") throw new ApiError(400, `${field.label} không hợp lệ.`);
      return value;
  }
}

const keyOf = (def: KindDef, raw: string | null) =>
  def.pk === "id" ? id(raw, "Mã") : str(raw, "Mã", 100);

/** A course that is already scheduled must not gain a lecturer double-booked elsewhere or outgrow its rooms. */
async function checkCourseEdit(client: PoolClient, courseId: number, lecturerId: number, students: number) {
  const old = (await client.query<{ lecturer_id: number; students: number }>("select lecturer_id, students from courses where id = $1 for update", [courseId])).rows[0];
  if (!old) throw new ApiError(404, "Không tìm thấy bản ghi.");

  if (old.lecturer_id !== lecturerId) {
    const clash = (
      await client.query<{ day: number; session: string; code: string }>(
        `select s1.day, s1.session, c2.code
           from schedules s1
           join schedules s2 on s2.semester_id = s1.semester_id and s2.day = s1.day
                            and s2.session = s1.session and s2.course_id <> s1.course_id
           join courses c2 on c2.id = s2.course_id
          where s1.course_id = $1 and c2.lecturer_id = $2 limit 1`,
        [courseId, lecturerId]
      )
    ).rows[0];
    if (clash) {
      throw new ApiError(409, `Giảng viên mới đã dạy lớp ${clash.code} vào Thứ ${clash.day} (${clash.session}), trùng với lịch của lớp này. Hãy xóa hoặc đổi lịch trước.`);
    }
  }

  if (students > old.students) {
    const small = (
      await client.query<{ room_code: string; capacity: number }>(
        `select r.code as room_code, r.capacity from schedules s join rooms r on r.code = s.room_code
          where s.course_id = $1 and r.capacity < $2 limit 1`,
        [courseId, students]
      )
    ).rows[0];
    if (small) throw new ApiError(409, `Sĩ số ${students} vượt sức chứa phòng ${small.room_code} (${small.capacity} chỗ) mà lớp đang được xếp.`);
  }
}

// Only one semester may be current at a time.
const SINGLE_ACTIVE = "update semesters set is_active = false where id <> $1";

export const POST = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const body = await readJson(request);
  const values = def.fields.map((field) => parse(field, body[field.key]));
  const cols = def.fields.map((field) => field.col);

  await transaction(async (client) => {
    if (def.scoped) {
      const semester = await client.query<{ id: number }>("select id from semesters where name = $1", [str(body.semester, "Học kỳ", 100)]);
      if (!semester.rows[0]) throw new ApiError(404, "Không tìm thấy học kỳ.");
      cols.push("semester_id");
      values.push(semester.rows[0].id);
    }
    const marks = values.map((_, i) => `$${i + 1}`).join(", ");
    const created = await client.query<{ k: number | string }>(
      `insert into ${def.table} (${cols.join(", ")}) values (${marks}) returning ${def.pk} as k`,
      values
    );
    if (def.table === "semesters" && body.isActive === true) await client.query(SINGLE_ACTIVE, [created.rows[0].k]);
  });
  return Response.json({ ok: true }, { status: 201 });
});

export const PATCH = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const key = keyOf(def, new URL(request.url).searchParams.get("id"));
  const body = await readJson(request);
  const fields = def.fields.filter((field) => !field.fixed);
  const values = fields.map((field) => parse(field, body[field.key]));

  await transaction(async (client) => {
    if (def.table === "courses") {
      const next = Object.fromEntries(fields.map((field, i) => [field.key, values[i]]));
      await checkCourseEdit(client, key as number, next.lecturerId as number, next.students as number);
    }
    const sets = fields.map((field, i) => `${field.col} = $${i + 1}`).join(", ");
    const updated = await client.query(`update ${def.table} set ${sets} where ${def.pk} = $${values.length + 1}`, [...values, key]);
    if (!updated.rowCount) throw new ApiError(404, "Không tìm thấy bản ghi.");
    if (def.table === "semesters" && body.isActive === true) await client.query(SINGLE_ACTIVE, [key]);
  });
  return Response.json({ ok: true });
});

export const DELETE = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const key = keyOf(def, new URL(request.url).searchParams.get("id"));
  const result = await pool.query(`delete from ${def.table} where ${def.pk} = $1`, [key]);
  if (!result.rowCount) throw new ApiError(404, "Không tìm thấy bản ghi.");
  return Response.json({ deleted: true });
});
