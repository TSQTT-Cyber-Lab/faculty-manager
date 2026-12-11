import { PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { loadPage } from "@/lib/page";
import { ScheduleBoard } from "./ScheduleBoard";

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { user, snap } = await loadPage(searchParams);
  return (
    <>
      <PageHeader title="Lịch giảng dạy" subtitle={snap.semester?.name ?? "Chưa có học kỳ"} />
      <ScheduleBoard
        canEdit={isAdmin(user.role)}
        semester={snap.semester?.name ?? ""}
        courses={snap.courses}
        lecturers={snap.lecturers.map((l) => ({ id: l.id, name: l.name }))}
        rooms={snap.rooms}
        schedules={snap.schedules}
      />
    </>
  );
}
