"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react";
import { api } from "@/lib/client";

export function ChangePasswordForm({ forced = false }: { forced?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError(null);
    setDone(false);
    if (form.get("next") !== form.get("confirm")) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/password", "POST", { current: form.get("current"), next: form.get("next") });
      formElement.reset();
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đổi mật khẩu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card max-w-lg space-y-5 p-6">
      {forced && (
        <p className="rounded-xl border border-gold-300 bg-gold-50 p-3.5 text-sm text-gold-800">
          Đây là lần đăng nhập đầu tiên hoặc mật khẩu vừa được đặt lại. Hãy đặt mật khẩu mới để tiếp tục.
        </p>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </div>
      )}
      {done && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> Đã đổi mật khẩu.
        </div>
      )}
      <div>
        <label htmlFor="current" className="label">Mật khẩu hiện tại</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className="input" />
      </div>
      <div>
        <label htmlFor="next" className="label">Mật khẩu mới</label>
        <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required className="input" />
        <p className="mt-1.5 text-xs text-slate-500">Tối thiểu 8 ký tự.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">Nhập lại mật khẩu mới</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className="input" />
      </div>
      <button type="submit" disabled={busy} className="btn-primary">
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Đổi mật khẩu
      </button>
    </form>
  );
}
