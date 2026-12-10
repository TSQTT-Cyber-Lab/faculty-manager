import { errorResponse, readJson, requireRole, requireUser, ApiError } from "@/lib/api-auth";

interface ScheduleInput {
  courseId: number;
  day: number;
  session: "Sáng" | "Chiều";
  room: string;
}

function isScheduleInput(value: unknown): value is ScheduleInput {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.courseId === "number" &&
    Number.isInteger(item.courseId) &&
    typeof item.day === "number" &&
    Number.isInteger(item.day) &&
    item.day >= 2 &&
    item.day <= 7 &&
    (item.session === "Sáng" || item.session === "Chiều") &&
    typeof item.room === "string" &&
    item.room.length > 0
  );
}

export async function POST(request: Request) {
  try {
    const { supabase, profile } = await requireUser();
    requireRole(profile, ["admin"]);

    const body = await readJson(request);
    if (
      typeof body !== "object" ||
      body === null ||
      !("semester" in body) ||
      !("schedules" in body) ||
      typeof body.semester !== "string" ||
      !Array.isArray(body.schedules) ||
      body.schedules.length === 0 ||
      body.schedules.length > 500
    ) {
      throw new ApiError("Dữ liệu lịch học không hợp lệ hoặc vượt quá 500 dòng.", 400);
    }

    const { data: semester, error: semesterError } = await supabase
      .from("semesters")
      .select("id")
      .eq("name", body.semester)
      .maybeSingle();
    if (semesterError) {
      throw new ApiError(`Không thể xác định học kỳ: ${semesterError.message}`, 500);
    }
    if (!semester) throw new ApiError("Học kỳ không tồn tại.", 400);

    if (!body.schedules.every(isScheduleInput)) {
      throw new ApiError("Có dòng lịch chứa dữ liệu không hợp lệ.", 400);
    }
    const schedules = body.schedules;

    const { data, error } = await supabase
      .from("schedules")
      .insert(
        schedules.map((item) => ({
          semester_id: semester.id,
          course_id: item.courseId,
          day: item.day,
          session: item.session,
          room_code: item.room,
          created_by: profile.user_id,
        }))
      )
      .select("*");

    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      throw new ApiError(`Không thể lưu lịch: ${error.message}`, status);
    }

    return Response.json({
      schedules: data.map((item) => ({
        id: item.id,
        courseId: item.course_id,
        day: item.day,
        session: item.session,
        room: item.room_code,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { supabase, profile } = await requireUser();
    requireRole(profile, ["admin"]);
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) throw new ApiError("Mã lịch không hợp lệ.", 400);

    const { data, error } = await supabase
      .from("schedules")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError(`Không thể xóa lịch: ${error.message}`, 400);
    if (!data) throw new ApiError("Lịch không tồn tại hoặc bạn không có quyền xóa.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
