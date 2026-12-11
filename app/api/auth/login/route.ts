import { createSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { ApiError, readJson, route, str } from "@/lib/http";
import { verifyPassword } from "@/lib/password";

// In-memory throttle: 5 failures per username+IP per 15 minutes.
// shortcut: per-process only, move to the database if the app ever runs on several instances.
const failures = new Map<string, { count: number; since: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

export const POST = route(async (request: Request) => {
  const body = await readJson(request);
  const username = str(body.username, "Tên đăng nhập", 100);
  const password = str(body.password, "Mật khẩu", 200);

  const key = `${username.toLowerCase()}|${request.headers.get("x-forwarded-for") ?? "local"}`;
  const entry = failures.get(key);
  if (entry && Date.now() - entry.since < WINDOW_MS && entry.count >= MAX_FAILURES) {
    throw new ApiError(429, "Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.");
  }

  const rows = await query<{ id: string; password_hash: string; is_active: boolean }>(
    "select id, password_hash, is_active from users where lower(username) = lower($1)",
    [username]
  );
  const user = rows[0];
  const valid = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !valid || !user.is_active) {
    const fresh = entry && Date.now() - entry.since < WINDOW_MS ? entry : { count: 0, since: Date.now() };
    failures.set(key, { count: fresh.count + 1, since: fresh.since });
    throw new ApiError(401, "Tên đăng nhập hoặc mật khẩu không đúng.");
  }

  failures.delete(key);
  await createSession(user.id);
  return Response.json({ ok: true });
});
