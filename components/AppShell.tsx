"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/client";

interface Props {
  user: { fullName: string; roleLabel: string; isAdmin: boolean };
  semesters: string[];
  children: React.ReactNode;
}

const NAV = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/schedule", label: "Lịch giảng dạy", icon: CalendarDays },
  { href: "/research", label: "Nghiên cứu khoa học", icon: FlaskConical },
  { href: "/advising", label: "Cố vấn & hướng dẫn", icon: Users },
  { href: "/reports", label: "Báo cáo giờ chuẩn", icon: BarChart3 },
  { href: "/catalog", label: "Danh mục", icon: Library, adminOnly: true },
  { href: "/users", label: "Quản lý tài khoản", icon: UserCog, adminOnly: true },
  { href: "/account", label: "Đổi mật khẩu", icon: KeyRound },
];

function Navigation({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hk = useSearchParams().get("hk");
  return (
    <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
      {NAV.filter((item) => !item.adminOnly || isAdmin).map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={hk && href !== "/account" ? `${href}?hk=${encodeURIComponent(hk)}` : href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium transition-colors ${
              active
                ? "bg-white/12 text-white shadow-[inset_3px_0_0_var(--color-gold-400)]"
                : "text-navy-200 hover:bg-white/8 hover:text-white"
            }`}
          >
            <Icon className={`size-5 ${active ? "text-gold-400" : ""}`} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function SemesterPicker({ semesters }: { semesters: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const hk = useSearchParams().get("hk") ?? "";
  if (semesters.length === 0) return null;
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="hidden font-medium sm:inline">Học kỳ</span>
      <select
        value={semesters.includes(hk) ? hk : ""}
        onChange={(event) => router.push(event.target.value ? `${pathname}?hk=${encodeURIComponent(event.target.value)}` : pathname)}
        className="input min-h-10 w-auto py-1 text-sm font-semibold text-navy-800"
        aria-label="Chọn học kỳ"
      >
        <option value="">Học kỳ hiện hành</option>
        {semesters.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}

export function AppShell({ user, semesters, children }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await api("/api/auth/logout", "POST").catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  const brand = (
    <Link href="/" className="block px-2" aria-label="Trang tổng quan">
      <Image src="/brand/vpu-logo-gold.svg" alt="Đại học Victoria Thái Bình Dương" width={454} height={127} unoptimized className="h-auto w-44" priority />
    </Link>
  );

  const account = (
    <div className="border-t border-white/10 pt-4">
      <div className="px-2">
        <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
        <p className="mt-0.5 text-xs font-medium text-gold-400">{user.roleLabel}</p>
      </div>
      <button onClick={logout} className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium text-navy-200 transition-colors hover:bg-white/8 hover:text-white">
        <LogOut className="size-5" aria-hidden /> Đăng xuất
      </button>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col justify-between gap-6 overflow-y-auto bg-navy-900 p-4 lg:flex">
        <div className="space-y-8 pt-3">
          {brand}
          <Suspense fallback={null}><Navigation isAdmin={user.isAdmin} /></Suspense>
        </div>
        {account}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <button className="absolute inset-0 bg-navy-950/60" aria-label="Đóng menu" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col justify-between gap-6 overflow-y-auto bg-navy-900 p-4">
            <div className="space-y-8 pt-3">
              {brand}
              <Suspense fallback={null}><Navigation isAdmin={user.isAdmin} onNavigate={() => setOpen(false)} /></Suspense>
            </div>
            {account}
          </aside>
        </div>
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-8">
          <button className="btn-ghost size-11 p-0 lg:hidden" onClick={() => setOpen(!open)} aria-label="Mở menu" aria-expanded={open}>
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
          <div className="ml-auto flex items-center gap-4">
            <Suspense fallback={null}><SemesterPicker semesters={semesters} /></Suspense>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
