import { BookOpen, CalendarCheck, FlaskConical, Hourglass, TriangleAlert, Users } from "lucide-react";
import { TeamSection } from "@/components/TeamSection";
import { Empty, PageHeader, StatCard } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { loadPage } from "@/lib/page";

function Bar({ value, norm, tone }: { value: number; norm: number; tone: string }) {
  const percent = norm > 0 ? Math.min(100, (value / norm) * 100) : 100;
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${Math.round(percent)}% định mức`}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { user, snap } = await loadPage(searchParams);
  const admin = isAdmin(user.role);
  const pending = snap.research.filter((work) => work.status === "PENDING");
  const under = snap.stats.filter((item) => item.teachingBalance < 0 || item.researchBalance < 0);

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        subtitle={snap.semester ? `Tổng quan ${snap.semester.name}` : "Chưa có học kỳ nào trong hệ thống."}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label={admin ? "Giảng viên" : "Giảng viên trong khoa"} value={snap.lecturers.length} />
        <StatCard icon={BookOpen} label="Lớp học phần" value={snap.courses.length} hint={`${snap.courses.reduce((s, c) => s + c.students, 0)} sinh viên`} tone="gold" />
        <StatCard icon={CalendarCheck} label="Buổi đã xếp lịch" value={snap.schedules.length} hint={`${Math.max(0, snap.courses.length - snap.schedules.length)} lớp chưa xếp`} tone="green" />
        <StatCard icon={FlaskConical} label="Công trình chờ duyệt" value={pending.length} tone={pending.length ? "red" : "navy"} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-6" aria-labelledby="workload">
          <h2 id="workload" className="text-lg font-bold text-navy-900">Hiệu suất giờ chuẩn</h2>
          <p className="mb-5 text-sm text-slate-500">Thực hiện so với định mức giảng dạy và nghiên cứu.</p>
          {snap.stats.length === 0 ? (
            <Empty>Chưa có dữ liệu giờ chuẩn.</Empty>
          ) : (
            <ul className="space-y-6">
              {snap.stats.map((item) => (
                <li key={item.id}>
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{item.name}</span>
                    <span className="text-xs text-slate-500">{item.code}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex justify-between text-xs text-slate-600">
                        <span>Giảng dạy</span>
                        <span className="tabular-nums">{item.totalTeaching}/{item.normTeaching} giờ</span>
                      </div>
                      <Bar value={item.totalTeaching} norm={item.normTeaching} tone="bg-navy-700" />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs text-slate-600">
                        <span>Nghiên cứu</span>
                        <span className="tabular-nums">{item.totalResearch}/{item.normResearch} giờ</span>
                      </div>
                      <Bar value={item.totalResearch} norm={item.normResearch} tone="bg-gold-400" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-6" aria-labelledby="alerts">
          <h2 id="alerts" className="mb-4 text-lg font-bold text-navy-900">Cần lưu ý</h2>
          <ul className="space-y-3">
            {admin && pending.length > 0 && (
              <li className="flex gap-3 rounded-xl bg-gold-50 p-3.5 text-sm text-gold-800">
                <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
                {pending.length} công trình đang chờ phê duyệt.
              </li>
            )}
            {under.map((item) => (
              <li key={item.id} className="flex gap-3 rounded-xl bg-red-50 p-3.5 text-sm text-red-800">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <strong>{item.name}</strong> còn thiếu{" "}
                  {[item.teachingBalance < 0 && `${Math.abs(item.teachingBalance)} giờ giảng dạy`, item.researchBalance < 0 && `${Math.abs(item.researchBalance)} giờ NCKH`]
                    .filter(Boolean)
                    .join(", ")}
                  .
                </span>
              </li>
            ))}
            {pending.length === 0 && under.length === 0 && <Empty>Mọi chỉ số đều ổn.</Empty>}
          </ul>
        </section>
      </div>
      <TeamSection />
    </>
  );
}
