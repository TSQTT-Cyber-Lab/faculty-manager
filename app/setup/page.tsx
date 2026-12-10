export default function SetupPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-semibold text-blue-700">
          Đại học Victoria Thái Bình Dương
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Hoàn tất cấu hình Supabase
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Tạo dự án Supabase, chạy migration trong thư mục{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5">
            supabase/migrations
          </code>{" "}
          và thiết lập hai biến môi trường sau trong môi trường local hoặc Vercel:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm text-slate-100">
          NEXT_PUBLIC_SUPABASE_URL=...
          {"\n"}NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
        </pre>
        <p className="mt-4 text-sm text-slate-600">
          Không đưa khóa service role vào biến có tiền tố{" "}
          <code>NEXT_PUBLIC_</code> hoặc vào mã nguồn.
        </p>
      </section>
    </main>
  );
}
