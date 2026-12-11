"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Power, UserPlus } from "lucide-react";
import { Notice } from "@/components/ui";
import { api } from "@/lib/client";
import type { Role } from "@/lib/auth";

export interface UserRow {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  lecturerId: number | null;
  lecturerName: string | null;
  isActive: boolean;
  createdAt: string;
  manageable: boolean;
}

interface Props {
  users: UserRow[];
  lecturers: { id: number; name: string }[];
  roles: { value: Role; label: string }[];
  labels: Record<Role, string>;
}

const ROLE_TONE: Record<Role, string> = {
  super_admin: "bg-navy-900 text-gold-400",
  admin: "bg-navy-100 text-navy-800",
  advisor: "bg-gold-50 text-gold-800",
  faculty: "bg-slate-100 text-slate-700",
};

export function UsersBoard({ users, lecturers, roles, labels }: Props) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(roles[0]?.value ?? "faculty");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const needsLecturer = role === "advisor" || role === "faculty";

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(null); setOk(null);
    try {
      await action();
      setOk(success);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thao tác thất bại.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const f = new FormData(formElement);
    const done = await run(
      () => api("/api/users", "POST", {
        username: f.get("username"), fullName: f.get("fullName"), password: f.get("password"),
        role, lecturerId: needsLecturer ? Number(f.get("lecturerId")) : null,
      }),
      "Đã tạo tài khoản. Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu."
    );
    if (done) formElement.reset();
  }

  function resetPassword(user: UserRow) {
    const password = window.prompt(`Mật khẩu tạm mới cho ${user.username} (tối thiểu 8 ký tự):`);
    if (password) void run(() => api(`/api/users/${user.id}`, "PATCH", { password }), "Đã đặt lại mật khẩu và đăng xuất các phiên cũ.");
  }

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}

      {roles.length > 0 && (
        <section className="card p-6" aria-labelledby="new-user">
          <h2 id="new-user" className="mb-4 text-lg font-bold text-navy-900">Tạo tài khoản mới</h2>
          <form onSubmit={onCreate} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label htmlFor="username" className="label">Tên đăng nhập</label>
              <input id="username" name="username" required minLength={3} maxLength={50} autoComplete="off" className="input" />
            </div>
            <div>
              <label htmlFor="fullName" className="label">Họ và tên</label>
              <input id="fullName" name="fullName" required maxLength={200} className="input" />
            </div>
            <div>
              <label htmlFor="password" className="label">Mật khẩu tạm</label>
              <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
            </div>
            <div>
              <label htmlFor="role" className="label">Vai trò</label>
              <select id="role" value={role} onChange={(e) => setRole(e.target.value as Role)} className="input">
                {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            {needsLecturer && (
              <div>
                <label htmlFor="lecturerId" className="label">Giảng viên liên kết</label>
                <select id="lecturerId" name="lecturerId" required className="input">
                  {lecturers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            )}
            <div className="flex items-end">
              <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} Tạo tài khoản
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="card overflow-hidden" aria-labelledby="user-list">
        <h2 id="user-list" className="border-b border-slate-100 px-6 py-4 text-lg font-bold text-navy-900">Danh sách tài khoản ({users.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem]">
            <thead className="bg-navy-50">
              <tr><th className="th">Tài khoản</th><th className="th">Vai trò</th><th className="th">Giảng viên</th><th className="th">Trạng thái</th><th className="th text-right">Thao tác</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="td"><p className="font-semibold text-navy-900">{u.fullName}</p><p className="text-xs text-slate-500">{u.username}</p></td>
                  <td className="td"><span className={`badge ${ROLE_TONE[u.role]}`}>{labels[u.role]}</span></td>
                  <td className="td text-slate-600">{u.lecturerName ?? "—"}</td>
                  <td className="td"><span className={`badge ${u.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-brand-red"}`}>{u.isActive ? "Hoạt động" : "Đã khóa"}</span></td>
                  <td className="td">
                    {u.manageable ? (
                      <div className="flex justify-end gap-2">
                        <button disabled={busy} onClick={() => resetPassword(u)} className="btn-ghost min-h-10"><KeyRound className="size-4" aria-hidden /> Đặt lại MK</button>
                        <button disabled={busy} onClick={() => run(() => api(`/api/users/${u.id}`, "PATCH", { isActive: !u.isActive }), u.isActive ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.")} className={u.isActive ? "btn-danger min-h-10" : "btn-ghost min-h-10"}>
                          <Power className="size-4" aria-hidden /> {u.isActive ? "Khóa" : "Mở khóa"}
                        </button>
                      </div>
                    ) : (
                      <p className="text-right text-xs text-slate-400">Không đủ quyền</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
