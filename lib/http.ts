import { getCurrentUser, isAdmin, type Role, type SessionUser } from "./auth";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

interface GuardOptions {
  /** Restrict to administrators (admin, super_admin). */
  adminOnly?: boolean;
  roles?: Role[];
  /** Allow users who still must change their initial password. */
  allowPasswordChange?: boolean;
}

/** Authenticates an API request, checks origin for writes, and enforces role rules. */
export async function guard(request: Request, options: GuardOptions = {}): Promise<SessionUser> {
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host")) {
      throw new ApiError(403, "Yêu cầu bị từ chối do nguồn không hợp lệ.");
    }
  }
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Vui lòng đăng nhập để tiếp tục.");
  if (user.mustChangePassword && !options.allowPasswordChange) {
    throw new ApiError(403, "Bạn cần đổi mật khẩu khởi tạo trước khi tiếp tục.");
  }
  if (options.adminOnly && !isAdmin(user.role)) throw new ApiError(403, "Bạn không có quyền thực hiện thao tác này.");
  if (options.roles && !options.roles.includes(user.role)) {
    throw new ApiError(403, "Bạn không có quyền thực hiện thao tác này.");
  }
  return user;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // fall through
  }
  throw new ApiError(400, "Dữ liệu gửi lên không hợp lệ.");
}

export const str = (value: unknown, label: string, max = 500) => {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new ApiError(400, `${label} không hợp lệ.`);
  }
  return value.trim();
};

export const num = (value: unknown, label: string, min = 0, max = 100_000) => {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) {
    throw new ApiError(400, `${label} không hợp lệ.`);
  }
  return n;
};

export const id = (value: unknown, label = "Mã") => num(value, label, 1, Number.MAX_SAFE_INTEGER);

/** Wraps a route handler so thrown ApiErrors and common database errors become JSON responses. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
      const code = (error as { code?: string }).code;
      if (code === "23505") return Response.json({ error: "Dữ liệu bị trùng với bản ghi đã có." }, { status: 409 });
      if (code === "23503" || code === "23001") return Response.json({ error: "Dữ liệu tham chiếu không tồn tại hoặc đang được sử dụng." }, { status: 409 });
      // e.g. deleting a lecturer still linked to a faculty/advisor account.
      if (code === "23514") return Response.json({ error: "Thao tác vi phạm ràng buộc dữ liệu (ví dụ giảng viên đang gắn với tài khoản)." }, { status: 409 });
      console.error(error);
      return Response.json({ error: "Lỗi máy chủ, vui lòng thử lại." }, { status: 500 });
    }
  };
}
