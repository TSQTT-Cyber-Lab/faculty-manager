import { Empty, PageHeader } from "@/components/ui";
import { loadPage } from "@/lib/page";
import { NoteForm } from "./NoteForm";

export default async function AdvisingPage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { user, snap } = await loadPage(searchParams);
  const canNote = user.role !== "faculty";
  const lecturerName = (id: number) => snap.lecturers.find((l) => l.id === id)?.name ?? "";

  return (
    <>
      <PageHeader title="Cố vấn học tập & hướng dẫn sinh viên" />
      <div className="grid gap-6 xl:grid-cols-2">
        <section aria-labelledby="classes" className="space-y-4">
          <h2 id="classes" className="text-lg font-bold text-navy-900">Lớp cố vấn</h2>
          {snap.adminClasses.length === 0 ? (
            <Empty>Bạn chưa được phân công cố vấn lớp nào.</Empty>
          ) : (
            snap.adminClasses.map((c) => (
              <article key={c.id} className="card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-navy-900">{c.code}</h3>
                  <span className="badge bg-navy-50 text-navy-800">{c.cohort} · {c.totalStudents} SV</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">Cố vấn: {lecturerName(c.advisorId)}</p>
                <ul className="mt-4 space-y-2">
                  {c.notes.length === 0 && <li className="text-sm text-slate-500">Chưa có ghi chú.</li>}
                  {c.notes.map((n) => (
                    <li key={n.id} className="rounded-xl border-l-4 border-gold-400 bg-slate-50 p-3 text-sm">{n.body}</li>
                  ))}
                </ul>
                {canNote && <NoteForm classId={c.id} />}
              </article>
            ))
          )}
        </section>

        <section aria-labelledby="supervision" className="space-y-4">
          <h2 id="supervision" className="text-lg font-bold text-navy-900">Hướng dẫn sinh viên</h2>
          {snap.supervisions.length === 0 ? (
            <Empty>Chưa có sinh viên được hướng dẫn.</Empty>
          ) : (
            snap.supervisions.map((s) => (
              <article key={s.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-navy-900">{s.studentName}</h3>
                    <p className="text-xs text-slate-500">{s.studentCode} · GVHD: {lecturerName(s.lecturerId)}</p>
                  </div>
                  <span className="badge bg-gold-50 text-gold-800">{s.type} · {s.hours} giờ</span>
                </div>
                <p className="mt-3 text-sm text-slate-700">{s.topic}</p>
              </article>
            ))
          )}
        </section>
      </div>
    </>
  );
}
