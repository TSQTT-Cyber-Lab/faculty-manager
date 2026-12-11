import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { loadPage } from "@/lib/page";
import { CatalogBoard } from "./CatalogBoard";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { user, snap } = await loadPage(searchParams);
  if (!isAdmin(user.role)) redirect("/");

  return (
    <>
      <PageHeader
        title="Danh mục"
        subtitle="Quản lý học kỳ, giảng viên, lớp học phần theo học kỳ và phòng học."
      />
      <CatalogBoard
        semester={snap.semester?.name ?? ""}
        lecturers={snap.lecturers.map((l) => ({ id: l.id, name: l.name }))}
        rows={{
          semesters: snap.semesters,
          lecturers: snap.lecturers,
          courses: snap.courses,
          rooms: snap.rooms,
        }}
      />
    </>
  );
}
