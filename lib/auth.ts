import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { query } from "./db";

export type Role = "super_admin" | "admin" | "advisor" | "faculty";

/** Higher rank manages lower rank. advisor and faculty are peers and manage nobody. */
export const ROLE_RANK: Record<Role, number> = { super_admin: 3, admin: 2, advisor: 1, faculty: 1 };

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Quản trị hệ thống",
  admin: "Quản trị khoa",
  advisor: "Cố vấn học tập",
  faculty: "Giảng viên",
};

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  lecturerId: number | null;
  mustChangePassword: boolean;
}

export const SESSION_COOKIE = "fm_session";
const SESSION_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const isAdmin = (role: Role) => ROLE_RANK[role] >= ROLE_RANK.admin;
export const canManage = (actor: Role, target: Role) => ROLE_RANK[actor] > ROLE_RANK[target];
export const assignableRoles = (actor: Role) =>
  (Object.keys(ROLE_RANK) as Role[]).filter((role) => canManage(actor, role));

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await query("delete from sessions where expires_at < now()");
  await query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)", [
    hashToken(token),
    userId,
    expires,
  ]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await query("delete from sessions where token_hash = $1", [hashToken(token)]);
  jar.delete(SESSION_COOKIE);
}

/** Current signed-in, active user or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await query<SessionUser>(
    `select u.id, u.username, u.full_name as "fullName", u.role,
            u.lecturer_id as "lecturerId", u.must_change_password as "mustChangePassword"
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.is_active`,
    [hashToken(token)]
  );
  return rows[0] ?? null;
});
