import Image from "next/image";
import { redirect } from "next/navigation";
import { CalendarCheck, FlaskConical, GraduationCap, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

const features = [
  { icon: CalendarCheck, text: "Xếp lịch giảng dạy, tự động chặn trùng phòng và giảng viên" },
  { icon: FlaskConical, text: "Kê khai và phê duyệt công trình nghiên cứu khoa học" },
  { icon: GraduationCap, text: "Theo dõi giờ chuẩn, cố vấn học tập và hướng dẫn sinh viên" },
  { icon: ShieldCheck, text: "Phân quyền nhiều cấp: hệ thống, khoa, cố vấn, giảng viên" },
];

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-navy-900 px-6 py-8 text-white sm:px-12 lg:py-14">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 size-96 rounded-full bg-navy-700/60 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-gold-400/15 blur-3xl"
        />
        <Image
          src="/brand/vpu-logo-gold.svg"
          alt="Trường Đại học Victoria Thái Bình Dương"
          width={454}
          height={127}
          priority
          unoptimized
          className="relative h-auto w-56 sm:w-72"
        />
        <div className="relative my-10 hidden max-w-xl lg:block">
          <p className="text-sm font-semibold tracking-widest text-gold-400 uppercase">Khoa Hàng không và Công nghệ ứng dụng</p>
          <h1 className="mt-3 text-4xl leading-tight font-bold text-balance">
            Quản lý giảng viên gọn gàng, minh bạch, đúng định mức.
          </h1>
          <ul className="mt-10 space-y-5">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-4 text-navy-100">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-gold-400">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="pt-2 leading-snug">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative hidden text-sm text-navy-300 lg:block">
          © {new Date().getFullYear()} Trường Đại học Victoria Thái Bình Dương
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <h2 className="text-3xl font-bold text-navy-900">Đăng nhập</h2>
          <p className="mt-2 text-slate-600">Dùng tài khoản do quản trị viên cấp để truy cập hệ thống.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
