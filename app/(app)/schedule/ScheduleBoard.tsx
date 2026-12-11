"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Plus, Trash2, Upload } from "lucide-react";
import { Empty, Notice } from "@/components/ui";
import { api } from "@/lib/client";
import type { ScheduleItem } from "@/lib/data";
import type { Course } from "@/lib/stats";

interface Props {
  canEdit: boolean;
  semester: string;
  courses: Course[];
  lecturers: { id: number; name: string }[];
  rooms: { code: string; capacity: number }[];
  schedules: ScheduleItem[];
}

const DAYS = [2, 3, 4, 5, 6, 7];
const SESSIONS = ["Sáng", "Chiều"] as const;

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^﻿/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i += 1; } else quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell.trim()); cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (quoted) throw new Error("Tệp CSV có dấu ngoặc kép chưa được đóng.");
  return rows;
}

export function ScheduleBoard({ canEdit, semester, courses, lecturers, rooms, schedules }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const courseOf = (id: number) => courses.find((c) => c.id === id);
  const lecturerName = (id: number) => lecturers.find((l) => l.id === id)?.name ?? "";

  async function submit(rows: unknown[], success: string) {
    setBusy(true); setError(null); setOk(null);
    try {
      await api("/api/schedules", "POST", { semester, schedules: rows });
      setOk(success);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu lịch.");
    } finally {
      setBusy(false);
    }
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    void submit(
      [{ courseCode: f.get("course"), day: Number(f.get("day")), session: f.get("session"), room: f.get("room") }],
      "Đã xếp lịch thành công."
    );
  }

  async function onImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError(null); setOk(null);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("Tệp vượt quá giới hạn 10 MB.");
      const name = file.name.toLowerCase();
      let table: (string | number | Date | boolean | null)[][];
      if (name.endsWith(".csv")) table = parseCsv(await file.text());
      else if (name.endsWith(".xlsx")) {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        table = (await readXlsxFile(file))[0]?.data ?? [];
      } else throw new Error("Chỉ hỗ trợ tệp .csv hoặc .xlsx.");
      if (table.length < 2) throw new Error("Tệp cần có dòng tiêu đề và ít nhất một dòng lịch.");

      const headers = table[0].map((v) => normalize(String(v ?? "")));
      const col = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));
      const [cCode, cDay, cSession, cRoom] = [
        col(["malop", "malophocphan", "mamon", "coursecode", "code"]),
        col(["thu", "ngay", "day"]),
        col(["buoi", "ca", "session"]),
        col(["phong", "phonghoc", "room"]),
      ];
      if ([cCode, cDay, cSession, cRoom].some((c) => c < 0)) throw new Error("Thiếu cột bắt buộc. Cần có: Mã lớp, Thứ, Buổi, Phòng.");

      const rows = table.slice(1).map((r, i) => {
        const day = normalize(String(r[cDay] ?? "")).match(/^(?:thu)?([2-7])$/);
        const session = normalize(String(r[cSession] ?? ""));
        if (!day) throw new Error(`Dòng ${i + 2}: Thứ phải là số từ 2 đến 7.`);
        if (!session.startsWith("sang") && !session.startsWith("chieu")) throw new Error(`Dòng ${i + 2}: Buổi phải là "Sáng" hoặc "Chiều".`);
        return { courseCode: String(r[cCode] ?? "").trim(), day: Number(day[1]), session: session.startsWith("sang") ? "Sáng" : "Chiều", room: String(r[cRoom] ?? "").trim() };
      });
      await submit(rows, `Đã nhập ${rows.length} lịch học.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đọc tệp lịch.");
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob(["﻿Mã lớp,Thứ,Buổi,Phòng\r\nIT2030-02,2,Sáng,A201\r\n"], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "mau_lich_giang_day.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  async function remove(id: number) {
    setError(null); setOk(null);
    try {
      await api(`/api/schedules?id=${id}`, "DELETE");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa lịch.");
    }
  }

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="success">{ok}</Notice>}

      {canEdit && (
        <section className="card p-6" aria-labelledby="add-schedule">
          <h2 id="add-schedule" className="mb-4 text-lg font-bold text-navy-900">Thêm lịch giảng dạy</h2>
          <form onSubmit={onAdd} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto] xl:items-end">
            <div>
              <label htmlFor="course" className="label">Lớp học phần</label>
              <select id="course" name="course" required className="input">
                {courses.map((c) => <option key={c.id} value={c.code}>{c.code} · {c.name} ({c.students} SV)</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="day" className="label">Thứ</label>
              <select id="day" name="day" className="input">{DAYS.map((d) => <option key={d} value={d}>Thứ {d}</option>)}</select>
            </div>
            <div>
              <label htmlFor="session" className="label">Buổi</label>
              <select id="session" name="session" className="input">{SESSIONS.map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div>
              <label htmlFor="room" className="label">Phòng</label>
              <select id="room" name="room" className="input">{rooms.map((r) => <option key={r.code} value={r.code}>{r.code} ({r.capacity} chỗ)</option>)}</select>
            </div>
            <button type="submit" disabled={busy || courses.length === 0} className="btn-primary">
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />} Xếp lịch
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
            <input ref={fileRef} type="file" accept=".csv,.xlsx" onChange={onImport} className="sr-only" aria-label="Chọn tệp lịch .csv hoặc .xlsx" />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn-ghost"><Upload className="size-4" aria-hidden /> Nhập từ CSV/XLSX</button>
            <button type="button" onClick={downloadTemplate} className="btn-ghost"><Download className="size-4" aria-hidden /> Tải tệp mẫu</button>
            <p className="text-sm text-slate-500">Tối đa 500 dòng; nếu có một dòng xung đột, toàn bộ lô sẽ bị từ chối.</p>
          </div>
        </section>
      )}

      <section className="card overflow-hidden" aria-labelledby="timetable">
        <h2 id="timetable" className="border-b border-slate-100 px-6 py-4 text-lg font-bold text-navy-900">Thời khóa biểu</h2>
        {schedules.length === 0 ? (
          <div className="p-6"><Empty>Chưa có lịch giảng dạy nào trong học kỳ này.</Empty></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse">
              <thead>
                <tr className="bg-navy-50">
                  <th className="th w-24">Buổi</th>
                  {DAYS.map((d) => <th key={d} className="th">Thứ {d}</th>)}
                </tr>
              </thead>
              <tbody>
                {SESSIONS.map((session) => (
                  <tr key={session} className="border-t border-slate-100 align-top">
                    <th scope="row" className="td font-semibold text-navy-800">{session}</th>
                    {DAYS.map((day) => (
                      <td key={day} className="td space-y-2">
                        {schedules.filter((s) => s.day === day && s.session === session).map((s) => {
                          const course = courseOf(s.courseId);
                          return (
                            <div key={s.id} className="rounded-xl border-l-4 border-gold-400 bg-navy-50 p-3">
                              <p className="font-semibold text-navy-900">{course?.code}</p>
                              <p className="text-xs text-slate-600">{course?.name}</p>
                              <p className="mt-1 text-xs text-slate-600">{course ? lecturerName(course.lecturerId) : ""}</p>
                              <div className="mt-2 flex items-center justify-between">
                                <span className="badge bg-navy-700 text-white">{s.room}</span>
                                {canEdit && (
                                  <button onClick={() => remove(s.id)} aria-label={`Xóa lịch ${course?.code ?? ""}`} className="flex size-9 items-center justify-center rounded-lg text-brand-red hover:bg-red-50">
                                    <Trash2 className="size-4" aria-hidden />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
