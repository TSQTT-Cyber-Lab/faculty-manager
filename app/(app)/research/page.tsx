import { PageHeader } from "@/components/ui";
import { isAdmin } from "@/lib/auth";
import { loadPage } from "@/lib/page";
import { ResearchBoard } from "./ResearchBoard";

export default async function ResearchPage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { user, snap } = await loadPage(searchParams);
  return (
    <>
      <PageHeader title="Nghiên cứu khoa học" subtitle="Kê khai công trình, chia tỷ lệ đóng góp và phê duyệt." />
      <ResearchBoard
        semester={snap.semester?.name ?? ""}
        isAdmin={isAdmin(user.role)}
        userId={user.id}
        canSubmit={user.role !== "advisor"}
        ownLecturerId={user.lecturerId}
        lecturers={snap.lecturers.map((l) => ({ id: l.id, name: l.name }))}
        works={snap.research}
      />
    </>
  );
}
