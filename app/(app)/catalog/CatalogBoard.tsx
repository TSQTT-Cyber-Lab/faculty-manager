"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Empty, Notice } from "@/components/ui";
import { api } from "@/lib/client";
import { KINDS, type FieldDef, type Kind } from "@/lib/catalog";

type Row = Record<string, string | number | boolean>;

interface Props {
  semester: string;
  lecturers: { id: number; name: string }[];
  rows: Record<Kind, object[]>;
}

const TABS = Object.keys(KINDS) as Kind[];
const rowKey = (kind: Kind, row: Row) => String(row[KINDS[kind].pk]);

export function CatalogBoard({ semester, lecturers, rows }: Props) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("lecturers");
  const [editing, setEditing] = useState<string | null>(null);
  const [values, setValues] = useState<Row>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const def = KINDS[kind];
  const lecturerName = (id: unknown) => lecturers.find((l) => l.id === id)?.name ?? "—";

  function reset(next: Kind) {
    setKind(next);
    setEditing(null);
    setValues({});
    setError(null);
    setOk(null);
  }

  function edit(row: Row) {
    setEditing(rowKey(kind, row));
    setValues(row);
    setError(null);
    setOk(null);
  }

  function display(field: FieldDef, row: Row) {
    if (field.type === "lecturer") return lecturerName(row[field.key]);
    if (field.type === "checkbox") {
      return row[field.key] ? <span className="badge bg-emerald-50 text-emerald-700">Hiện hành</span> : "—";
    }
    return String(row[field.key]);
  }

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

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Empty form fields fall back to a sensible default so required numbers are never undefined.
    const body: Record<string, unknown> = { semester };
    for (const field of def.fields) {
      const value = values[field.key];
      body[field.key] =
        field.type === "checkbox" ? Boolean(value) : field.type === "text" ? (value ?? "") : value === undefined || value === "" ? "" : Number(value);
    }
    const url = `/api/catalog/${kind}${editing ? `?id=${encodeURIComponent(editing)}` : ""}`;
    const done = await run(() => api(url, editing ? "PATCH" : "POST", body), editing ? "Đã cập nhật." : "Đã thêm mới.");
    if (done) { setEditing(null); setValues({}); }
  }

  const list = rows[kind] as Row[];

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Loại danh mục" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={tab === kind}
            onClick={() => reset(tab)}
            className={`btn min-h-11 ${tab === kind ? "bg-navy-700 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-navy-50"}`}
          >
            {KINDS[tab].title} <span className="opacity-70">({rows[tab].length})</span>
          </button>
        ))}
      </div>

      {def.scoped && (
        <p className="rounded-xl bg-gold-50 p-3.5 text-sm text-gold-800">
          Lớp học phần thuộc học kỳ đang chọn: <strong>{semester || "chưa có học kỳ"}</strong>. Đổi học kỳ ở góc trên bên phải.
        </p>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}

      <div className="grid gap-6 xl:grid-cols-[22rem_1fr]">
        <section className="card h-fit p-6" aria-labelledby="form-title">
          <h2 id="form-title" className="mb-4 text-lg font-bold text-navy-900">
            {editing ? `Sửa ${def.title.toLowerCase()}` : `Thêm ${def.title.toLowerCase()}`}
          </h2>
          <form onSubmit={onSubmit} className="space-y-4">
            {def.fields.map((field) => {
              const fid = `f-${field.key}`;
              const readOnly = Boolean(editing && field.fixed);
              if (field.type === "checkbox") {
                return (
                  <label key={field.key} htmlFor={fid} className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-700">
                    <input id={fid} type="checkbox" checked={Boolean(values[field.key])} onChange={(e) => setValues({ ...values, [field.key]: e.target.checked })} className="size-5 accent-navy-700" />
                    {field.label}
                  </label>
                );
              }
              return (
                <div key={field.key}>
                  <label htmlFor={fid} className="label">{field.label}</label>
                  {field.type === "lecturer" ? (
                    <select id={fid} required value={String(values[field.key] ?? "")} onChange={(e) => setValues({ ...values, [field.key]: Number(e.target.value) })} className="input">
                      <option value="" disabled>Chọn giảng viên</option>
                      {lecturers.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  ) : (
                    <input
                      id={fid}
                      required
                      disabled={readOnly}
                      type={field.type === "number" ? "number" : "text"}
                      min={field.type === "number" ? (field.min ?? 0) : undefined}
                      max={field.max}
                      step={field.step}
                      maxLength={field.type === "text" ? 200 : undefined}
                      value={String(values[field.key] ?? "")}
                      onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                      className="input"
                    />
                  )}
                </div>
              );
            })}
            <div className="flex gap-2">
              <button type="submit" disabled={busy || (def.scoped && !semester)} className="btn-primary flex-1">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                {editing ? "Lưu thay đổi" : "Thêm mới"}
              </button>
              {editing && (
                <button type="button" onClick={() => { setEditing(null); setValues({}); }} className="btn-ghost" aria-label="Hủy sửa"><X className="size-4" aria-hidden /></button>
              )}
            </div>
          </form>
        </section>

        <section className="card overflow-hidden" aria-label={def.title}>
          {list.length === 0 ? (
            <div className="p-6"><Empty>Chưa có {def.title.toLowerCase()} nào.</Empty></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem]">
                <thead className="bg-navy-50">
                  <tr>
                    {def.fields.map((f) => <th key={f.key} className="th">{f.label}</th>)}
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((row) => (
                    <tr key={rowKey(kind, row)} className={`hover:bg-slate-50 ${editing === rowKey(kind, row) ? "bg-gold-50" : ""}`}>
                      {def.fields.map((f) => <td key={f.key} className="td">{display(f, row)}</td>)}
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => edit(row)} aria-label="Sửa" className="btn-ghost size-10 min-h-10 p-0"><Pencil className="size-4" aria-hidden /></button>
                          <button
                            disabled={busy}
                            onClick={() => window.confirm("Xóa bản ghi này?") && run(() => api(`/api/catalog/${kind}?id=${encodeURIComponent(rowKey(kind, row))}`, "DELETE"), "Đã xóa.")}
                            aria-label="Xóa"
                            className="btn-danger size-10 min-h-10 p-0"
                          ><Trash2 className="size-4" aria-hidden /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
