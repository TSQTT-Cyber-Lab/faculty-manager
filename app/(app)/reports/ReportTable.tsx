"use client";

import { useState } from "react";
import { Download, Search } from "lucide-react";
import { Empty, signed } from "@/components/ui";
import type { LecturerStat } from "@/lib/stats";

const tone = (value: number) => (value < 0 ? "text-brand-red" : "text-emerald-700");

export function ReportTable({ semester, stats }: { semester: string; stats: LecturerStat[] }) {
  const [term, setTerm] = useState("");
  const needle = term.trim().toLowerCase();
  const rows = stats.filter((s) => s.name.toLowerCase().includes(needle) || s.code.toLowerCase().includes(needle));

  function exportCsv() {
    const header = ["Mã GV", "Họ tên", "Chức danh", "Định mức GD", "Thực hiện GD", "Vượt/Thiếu GD", "Định mức NCKH", "Thực hiện NCKH", "Vượt/Thiếu NCKH"];
    const body = rows.map((s) => [s.code, s.name, s.rank, s.normTeaching, s.totalTeaching, s.teachingBalance, s.normResearch, s.totalResearch, s.researchBalance]);
    const cell = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
    const csv = "﻿" + [header, ...body].map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Bao_cao_gio_chuan_${semester.replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Tìm theo tên hoặc mã giảng viên" aria-label="Tìm giảng viên" className="input pl-10" />
        </div>
        <button onClick={exportCsv} disabled={rows.length === 0} className="btn-gold"><Download className="size-4" aria-hidden /> Xuất CSV</button>
      </div>
      {rows.length === 0 ? (
        <div className="p-6"><Empty>Không có giảng viên phù hợp.</Empty></div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem]">
            <thead className="bg-navy-50">
              <tr>
                <th className="th">Giảng viên</th>
                <th className="th text-right">Định mức GD</th>
                <th className="th text-right">Thực hiện GD</th>
                <th className="th text-right">Chênh lệch</th>
                <th className="th text-right">Định mức NCKH</th>
                <th className="th text-right">Thực hiện NCKH</th>
                <th className="th text-right">Chênh lệch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="td"><p className="font-semibold text-navy-900">{s.name}</p><p className="text-xs text-slate-500">{s.code} · {s.rank}</p></td>
                  <td className="td text-right">{s.normTeaching}</td>
                  <td className="td text-right">{s.totalTeaching}<span className="block text-xs text-slate-500">{s.teachingHours} lớp + {s.supervisionHours} HD</span></td>
                  <td className={`td text-right font-semibold ${tone(s.teachingBalance)}`}>{signed(s.teachingBalance)}</td>
                  <td className="td text-right">{s.normResearch}</td>
                  <td className="td text-right">{s.totalResearch}</td>
                  <td className={`td text-right font-semibold ${tone(s.researchBalance)}`}>{signed(s.researchBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
