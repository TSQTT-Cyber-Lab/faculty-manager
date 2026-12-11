"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Plus, Trash2, X } from "lucide-react";
import { Empty, Notice } from "@/components/ui";
import { api } from "@/lib/client";
import type { AuthorShare, ResearchWork } from "@/lib/stats";

interface Props {
  semester: string;
  isAdmin: boolean;
  userId: string;
  canSubmit: boolean;
  ownLecturerId: number | null;
  lecturers: { id: number; name: string }[];
  works: ResearchWork[];
}

const CATEGORIES = [
  "Bài báo ISI/Scopus Q1",
  "Bài báo ISI/Scopus Q2",
  "Bài báo ISI/Scopus Q3-Q4",
  "Bài báo trong nước",
  "Hội thảo quốc tế",
  "Đề tài NCKH các cấp",
  "Sách, giáo trình",
];
const ROLES: { value: AuthorShare["role"]; label: string }[] = [
  { value: "MAIN", label: "Tác giả chính" },
  { value: "CORRESPONDING", label: "Tác giả liên hệ" },
  { value: "MEMBER", label: "Thành viên" },
];

export function ResearchBoard({ semester, isAdmin, userId, canSubmit, ownLecturerId, lecturers, works }: Props) {
  const router = useRouter();
  const [authors, setAuthors] = useState<AuthorShare[]>([
    { lecturerId: ownLecturerId ?? lecturers[0]?.id ?? 0, role: "MAIN", percent: 100 },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const total = authors.reduce((sum, a) => sum + Number(a.percent || 0), 0);
  const nameOf = (id: number) => lecturers.find((l) => l.id === id)?.name ?? `GV #${id}`;
  const update = (index: number, patch: Partial<AuthorShare>) =>
    setAuthors((list) => list.map((a, i) => (i === index ? { ...a, ...patch } : a)));

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true); setError(null); setOk(null);
    try {
      await action();
      if (success) setOk(success);
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thao tác thất bại.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const f = new FormData(formElement);
    const done = await run(
      () => api("/api/research", "POST", { semester, title: f.get("title"), category: f.get("category"), baseHours: Number(f.get("hours")), authors }),
      isAdmin ? "Đã ghi nhận công trình." : "Đã gửi công trình, đang chờ phê duyệt."
    );
    if (done) formElement.reset();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[26rem_1fr]">
      {canSubmit ? (
        <section className="card h-fit p-6" aria-labelledby="declare">
          <h2 id="declare" className="mb-4 text-lg font-bold text-navy-900">Kê khai công trình</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="title" className="label">Tên công trình</label>
              <input id="title" name="title" required maxLength={500} className="input" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <label htmlFor="category" className="label">Loại công trình</label>
                <select id="category" name="category" className="input">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              </div>
              <div>
                <label htmlFor="hours" className="label">Giờ quy đổi</label>
                <input id="hours" name="hours" type="number" min={0} max={5000} step="0.5" defaultValue={200} required className="input" />
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="label">Tác giả & tỷ lệ đóng góp</legend>
              {authors.map((a, i) => (
                <div key={i} className="grid grid-cols-[1fr_5.5rem_2.75rem] gap-2 rounded-xl bg-slate-50 p-3">
                  <select aria-label="Giảng viên" value={a.lecturerId} onChange={(e) => update(i, { lecturerId: Number(e.target.value) })} className="input col-span-3 sm:col-span-1">
                    {lecturers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <input aria-label="Tỷ lệ phần trăm" type="number" min={0} max={100} step="0.5" value={a.percent} onChange={(e) => update(i, { percent: Number(e.target.value) })} className="input" />
                  <button type="button" disabled={authors.length <= 1} onClick={() => setAuthors((l) => l.filter((_, x) => x !== i))} aria-label="Xóa tác giả" className="btn-ghost p-0 text-slate-500"><X className="size-4" aria-hidden /></button>
                  <select aria-label="Vai trò" value={a.role} onChange={(e) => update(i, { role: e.target.value as AuthorShare["role"] })} className="input col-span-3 min-h-10 text-sm">
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setAuthors((l) => [...l, { lecturerId: lecturers[0]?.id ?? 0, role: "MEMBER", percent: 0 }])} className="btn-ghost min-h-10 text-navy-700"><Plus className="size-4" aria-hidden /> Thêm tác giả</button>
                <span className={`text-sm font-semibold tabular-nums ${Math.abs(total - 100) > 0.01 ? "text-brand-red" : "text-emerald-700"}`}>Tổng {total}%</span>
              </div>
            </fieldset>

            {error && <Notice kind="error">{error}</Notice>}
            {ok && <Notice kind="success">{ok}</Notice>}
            <button type="submit" disabled={busy || Math.abs(total - 100) > 0.01} className="btn-primary w-full">
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {isAdmin ? "Ghi nhận công trình" : "Gửi phê duyệt"}
            </button>
          </form>
        </section>
      ) : (
        <Notice kind="success">Tài khoản cố vấn học tập không kê khai công trình nghiên cứu.</Notice>
      )}

      <section aria-labelledby="works" className="space-y-4">
        <h2 id="works" className="sr-only">Danh sách công trình</h2>
        {!canSubmit && error && <Notice kind="error">{error}</Notice>}
        {works.length === 0 ? (
          <Empty>Chưa có công trình nào trong học kỳ này.</Empty>
        ) : (
          works.map((w) => (
            <article key={w.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-bold text-navy-900">{w.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{w.category} · <span className="tabular-nums">{w.baseHours}</span> giờ quy đổi</p>
                </div>
                <span className={`badge ${w.status === "APPROVED" ? "bg-emerald-50 text-emerald-700" : "bg-gold-50 text-gold-800"}`}>
                  {w.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                </span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {w.authors.map((a) => (
                  <li key={a.lecturerId} className="badge bg-navy-50 text-navy-800">{nameOf(a.lecturerId)} · {a.percent}%</li>
                ))}
              </ul>
              {(isAdmin || (w.status === "PENDING" && w.createdBy === userId)) && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {isAdmin && w.status === "PENDING" && (
                    <button disabled={busy} onClick={() => run(() => api(`/api/research?id=${w.id}`, "PATCH"))} className="btn-primary min-h-10"><CheckCircle2 className="size-4" aria-hidden /> Phê duyệt</button>
                  )}
                  <button disabled={busy} onClick={() => window.confirm("Xóa công trình này?") && run(() => api(`/api/research?id=${w.id}`, "DELETE"))} className="btn-danger min-h-10"><Trash2 className="size-4" aria-hidden /> Xóa</button>
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
