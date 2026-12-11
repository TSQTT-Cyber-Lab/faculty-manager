import { PageHeader } from "@/components/ui";
import { loadPage } from "@/lib/page";
import { ReportTable } from "./ReportTable";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ hk?: string }> }) {
  const { snap } = await loadPage(searchParams);
  return (
    <>
      <PageHeader title="Báo cáo giờ chuẩn" subtitle={snap.semester?.name ?? "Chưa có học kỳ"} />
      <ReportTable semester={snap.semester?.name ?? ""} stats={snap.stats} />
    </>
  );
}
