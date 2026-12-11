import { pool, transaction } from "@/lib/db";
import { ApiError, guard, id, num, readJson, route, str } from "@/lib/http";

interface Row {
  courseCode: string;
  day: number;
  session: "Sáng" | "Chiều";
  room: string;
}

function parseRows(value: unknown): Row[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 500) {
    throw new ApiError(400, "Cần từ 1 đến 500 dòng lịch mỗi lần.");
  }
  return value.map((raw, index) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const at = `Dòng ${index + 1}`;
    const day = num(item.day, `${at}: Thứ`, 2, 7);
    if (!Number.isInteger(day)) throw new ApiError(400, `${at}: Thứ không hợp lệ.`);
    if (item.session !== "Sáng" && item.session !== "Chiều") {
      throw new ApiError(400, `${at}: Buổi phải là "Sáng" hoặc "Chiều".`);
    }
    return {
      courseCode: str(item.courseCode, `${at}: Mã lớp`, 100),
      day,
      session: item.session,
      room: str(item.room, `${at}: Phòng`, 50).toUpperCase(),
    };
  });
}

export const POST = route(async (request: Request) => {
  const user = await guard(request, { adminOnly: true });
  const body = await readJson(request);
  const semesterName = str(body.semester, "Học kỳ", 100);
  const rows = parseRows(body.schedules);

  // All-or-nothing: any conflict rolls back the whole batch.
  const created = await transaction(async (client) => {
    const semester = await client.query<{ id: number }>("select id from semesters where name = $1", [semesterName]);
    if (!semester.rows[0]) throw new ApiError(404, "Không tìm thấy học kỳ.");
    const semesterId = semester.rows[0].id;
    await client.query("lock table schedules in share row exclusive mode");

    const result: { id: number }[] = [];
    for (const [index, row] of rows.entries()) {
      const at = `Dòng ${index + 1}`;
      const course = (
        await client.query<{ id: number; code: string; students: number; lecturer_id: number }>(
          "select id, code, students, lecturer_id from courses where semester_id = $1 and lower(code) = lower($2)",
          [semesterId, row.courseCode]
        )
      ).rows[0];
      if (!course) throw new ApiError(400, `${at}: Không tìm thấy mã lớp "${row.courseCode}".`);

      const room = (await client.query<{ code: string; capacity: number }>("select code, capacity from rooms where upper(code) = $1", [row.room])).rows[0];
      if (!room) throw new ApiError(400, `${at}: Phòng "${row.room}" không có trong danh sách.`);
      if (course.students > room.capacity) {
        throw new ApiError(400, `${at}: Lớp ${course.code} (${course.students} SV) vượt sức chứa phòng ${room.code} (${room.capacity} chỗ).`);
      }

      const clash = (
        await client.query<{ code: string; room_code: string; lecturer_id: number; course_id: number }>(
          `select c.code, s.room_code, c.lecturer_id, s.course_id
             from schedules s join courses c on c.id = s.course_id
            where s.semester_id = $1 and s.day = $2 and s.session = $3
              and (s.room_code = $4 or c.lecturer_id = $5 or s.course_id = $6)
            limit 1`,
          [semesterId, row.day, row.session, room.code, course.lecturer_id, course.id]
        )
      ).rows[0];
      if (clash) {
        const reasons = [
          clash.room_code === room.code && `trùng phòng ${room.code}`,
          clash.lecturer_id === course.lecturer_id && "trùng giảng viên",
          clash.course_id === course.id && "trùng lớp học phần",
        ].filter(Boolean);
        throw new ApiError(409, `${at}: Xung đột lịch Thứ ${row.day} (${row.session}) với ${clash.code}: ${reasons.join(", ")}.`);
      }

      const inserted = await client.query<{ id: number }>(
        `insert into schedules (semester_id, course_id, day, session, room_code, created_by)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [semesterId, course.id, row.day, row.session, room.code, user.id]
      );
      result.push(inserted.rows[0]);
    }
    return result;
  });

  return Response.json({ created: created.length }, { status: 201 });
});

export const DELETE = route(async (request: Request) => {
  await guard(request, { adminOnly: true });
  const scheduleId = id(new URL(request.url).searchParams.get("id"), "Mã lịch");
  const deleted = await pool.query("delete from schedules where id = $1", [scheduleId]);
  if (!deleted.rowCount) throw new ApiError(404, "Không tìm thấy lịch.");
  return Response.json({ deleted: true });
});
