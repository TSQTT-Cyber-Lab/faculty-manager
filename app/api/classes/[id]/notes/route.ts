import { errorResponse, readJson, requireRole, requireUser, ApiError } from "@/lib/api-auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, profile } = await requireUser();
    requireRole(profile, ["admin", "advisor"]);
    const { id: rawId } = await context.params;
    const classId = Number(rawId);
    if (!Number.isInteger(classId) || classId < 1) {
      throw new ApiError("Mã lớp hành chính không hợp lệ.", 400);
    }

    const body = await readJson(request);
    if (
      typeof body !== "object" ||
      body === null ||
      !("text" in body) ||
      typeof body.text !== "string" ||
      !body.text.trim() ||
      body.text.trim().length > 2000
    ) {
      throw new ApiError("Ghi chú phải có từ 1 đến 2.000 ký tự.", 400);
    }

    const { data, error } = await supabase
      .from("class_notes")
      .insert({
        class_id: classId,
        body: body.text.trim(),
        created_by: profile.user_id,
      })
      .select("*")
      .single();
    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      throw new ApiError(`Không thể lưu ghi chú: ${error.message}`, status);
    }

    return Response.json({
      note: `${new Date(data.created_at).toLocaleDateString("vi-VN", { timeZone: "UTC" })}: ${data.body}`,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
