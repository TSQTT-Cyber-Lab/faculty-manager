import { errorResponse, readJson, requireRole, requireUser, ApiError } from "@/lib/api-auth";
import type { Json } from "@/lib/database.types";

interface AuthorInput {
  lecturerId: number;
  role: "MAIN" | "CORRESPONDING" | "MEMBER";
  percent: number;
}

function isAuthorInput(value: unknown): value is AuthorInput {
  if (typeof value !== "object" || value === null) return false;
  const author = value as Record<string, unknown>;
  return (
    typeof author.lecturerId === "number" &&
    Number.isInteger(author.lecturerId) &&
    typeof author.percent === "number" &&
    Number.isFinite(author.percent) &&
    author.percent >= 0 &&
    author.percent <= 100 &&
    (author.role === "MAIN" ||
      author.role === "CORRESPONDING" ||
      author.role === "MEMBER")
  );
}

export async function POST(request: Request) {
  try {
    const { supabase, profile } = await requireUser();
    requireRole(profile, ["admin", "faculty"]);
    const body = await readJson(request);
    if (
      typeof body !== "object" ||
      body === null ||
      !("semester" in body) ||
      !("title" in body) ||
      !("category" in body) ||
      !("baseHours" in body) ||
      !("authors" in body) ||
      typeof body.semester !== "string" ||
      typeof body.title !== "string" ||
      typeof body.category !== "string" ||
      !body.title.trim() ||
      typeof body.baseHours !== "number" ||
      !Number.isFinite(body.baseHours) ||
      Number(body.baseHours) < 0 ||
      !Array.isArray(body.authors) ||
      body.authors.length === 0
    ) {
      throw new ApiError("Thông tin công trình không hợp lệ.", 400);
    }

    if (!body.authors.every(isAuthorInput)) {
      throw new ApiError("Thông tin tác giả không hợp lệ.", 400);
    }
    const authors = body.authors;
    if (new Set(authors.map((author) => author.lecturerId)).size !== authors.length) {
      throw new ApiError("Không thể lặp lại cùng một giảng viên trong danh sách tác giả.", 400);
    }
    const totalPercent = authors.reduce((sum, author) => sum + author.percent, 0);
    if (Math.abs(totalPercent - 100) > 0.01) {
      throw new ApiError("Tổng tỷ lệ tác giả phải bằng 100%.", 400);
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

    const { data, error } = await supabase
      .from("research_works")
      .insert({
        semester_id: semester.id,
        title: body.title.trim(),
        category: body.category,
        base_hours: Number(body.baseHours),
        status: profile.role === "admin" ? "APPROVED" : "PENDING",
        authors: authors.map(
          (author) =>
            ({
              lecturerId: author.lecturerId,
              role: author.role,
              percent: author.percent,
            }) satisfies Json
        ),
        created_by: profile.user_id,
      })
      .select("*")
      .single();

    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      throw new ApiError(`Không thể lưu công trình: ${error.message}`, status);
    }

    return Response.json({
      research: {
        id: data.id,
        title: data.title,
        category: data.category,
        baseHours: Number(data.base_hours),
        status: data.status,
        authors,
      },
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
    if (!Number.isInteger(id) || id < 1) throw new ApiError("Mã công trình không hợp lệ.", 400);

    const { data, error } = await supabase
      .from("research_works")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError(`Không thể xóa công trình: ${error.message}`, 400);
    if (!data) throw new ApiError("Công trình không tồn tại hoặc bạn không có quyền xóa.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, profile } = await requireUser();
    requireRole(profile, ["admin"]);
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) {
      throw new ApiError("Mã công trình không hợp lệ.", 400);
    }

    const body = await readJson(request);
    if (
      typeof body !== "object" ||
      body === null ||
      !("status" in body) ||
      body.status !== "APPROVED"
    ) {
      throw new ApiError("Trạng thái duyệt không hợp lệ.", 400);
    }

    const { data, error } = await supabase
      .from("research_works")
      .update({ status: "APPROVED" })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) throw new ApiError(`Không thể duyệt công trình: ${error.message}`, 400);
    if (!data) throw new ApiError("Công trình không tồn tại hoặc bạn không có quyền duyệt.", 404);
    return Response.json({ id: data.id, status: data.status });
  } catch (error) {
    return errorResponse(error);
  }
}
