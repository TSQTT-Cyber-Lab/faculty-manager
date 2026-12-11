import { query } from "@/lib/db";
import { ApiError, guard, readJson, route, str } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";

export const POST = route(async (request: Request) => {
  const user = await guard(request, { allowPasswordChange: true });
  const body = await readJson(request);
  const current = str(body.current, "Mật khẩu hiện tại", 200);
  const next = str(body.next, "Mật khẩu mới", 200);
  if (next.length < 8) throw new ApiError(400, "Mật khẩu mới cần có ít nhất 8 ký tự.");
  if (next === current) throw new ApiError(400, "Mật khẩu mới phải khác mật khẩu hiện tại.");

  const rows = await query<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(current, rows[0].password_hash))) {
    throw new ApiError(400, "Mật khẩu hiện tại không đúng.");
  }
  await query("update users set password_hash = $1, must_change_password = false where id = $2", [
    await hashPassword(next),
    user.id,
  ]);
  return Response.json({ ok: true });
});
