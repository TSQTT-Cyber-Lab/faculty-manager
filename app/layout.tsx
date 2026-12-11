import type { Metadata } from "next";
import { Barlow } from "next/font/google";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quản lý giảng viên | Đại học Victoria Thái Bình Dương",
  description: "Hệ thống quản lý giờ chuẩn, lịch giảng dạy, nghiên cứu khoa học và cố vấn học tập.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={barlow.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
