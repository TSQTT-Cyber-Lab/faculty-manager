import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, UserProfileRow } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export interface RequestContext {
  supabase: SupabaseClient<Database>;
  profile: UserProfileRow;
}

export async function requireUser(): Promise<RequestContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || typeof userId !== "string") {
    throw new ApiError("Vui lòng đăng nhập để tiếp tục.", 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) {
    throw new ApiError(`Không thể tải hồ sơ người dùng: ${profileError.message}`, 500);
  }
  if (!profile) {
    throw new ApiError("Tài khoản chưa được quản trị viên cấp vai trò.", 403);
  }

  return { supabase, profile };
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ error: "Đã xảy ra lỗi không xác định." }, { status: 500 });
}

export function requireRole(
  profile: UserProfileRow,
  roles: UserProfileRow["role"][]
) {
  if (!roles.includes(profile.role)) {
    throw new ApiError("Bạn không có quyền thực hiện thao tác này.", 403);
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Dữ liệu gửi lên không phải JSON hợp lệ.", 400);
  }
}
