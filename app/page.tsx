"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  Users,
  BarChart3,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Download,
  FileText,
  Search,
  LogOut,
} from "lucide-react";

const normalizeHeader = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const parseCsv = (input: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const text = input.replace(/^\uFEFF/, "");

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (inQuotes && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === "," && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !inQuotes) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  if (inQuotes) throw new Error("Tệp CSV có dấu ngoặc kép chưa được đóng.");
  return rows;
};

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Máy chủ trả về phản hồi không hợp lệ (${response.status}).`);
  }

  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "error" in result &&
      typeof result.error === "string"
        ? result.error
        : `Yêu cầu thất bại (${response.status}).`;
    throw new Error(message);
  }
  return result as T;
}

// --- TYPES ---
type Role = "MAIN" | "CORRESPONDING" | "MEMBER";
type UserRole = "admin" | "faculty" | "advisor";

interface Lecturer {
  id: number;
  code: string;
  name: string;
  rank: string;
  normTeaching: number;
  normResearch: number;
  maxStudents: number;
}

interface CourseClass {
  id: number;
  code: string;
  name: string;
  lecturerId: number;
  students: number;
  periods: number;
  coeff: number;
}

interface ScheduleItem {
  id: number;
  courseId: number;
  day: number; // 2 -> 7
  session: "Sáng" | "Chiều";
  room: string;
}

interface AuthorShare {
  lecturerId: number;
  role: Role;
  percent: number;
}

interface ResearchWork {
  id: number;
  title: string;
  category: string;
  baseHours: number;
  status: "APPROVED" | "PENDING";
  authors: AuthorShare[];
}

interface AdminClass {
  id: number;
  code: string;
  cohort: string;
  totalStudents: number;
  advisorId: number;
  notes: string[];
}

interface Supervision {
  id: number;
  lecturerId: number;
  studentName: string;
  studentCode: string;
  type: "KLTN" | "Thực tập" | "SV NCKH";
  topic: string;
  hours: number;
}

interface AppProfile {
  fullName: string;
  role: UserRole;
  lecturerId: number | null;
}

interface BootstrapData {
  profile: AppProfile;
  semester: string;
  semesters: { id: number; name: string }[];
  lecturers: Lecturer[];
  courses: CourseClass[];
  rooms: { code: string; capacity: number }[];
  schedules: ScheduleItem[];
  researchList: ResearchWork[];
  adminClasses: AdminClass[];
  supervisions: Supervision[];
}

export default function FacultyManagementSystem() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"dashboard" | "schedule" | "research" | "advising" | "stats">("dashboard");
  const [semester, setSemester] = useState("HK1 (2026-2027)");
  const [semesters, setSemesters] = useState<BootstrapData["semesters"]>([]);
  const [profile, setProfile] = useState<AppProfile | null>(null);
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [courses, setCourses] = useState<CourseClass[]>([]);
  const [rooms, setRooms] = useState<BootstrapData["rooms"]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // State 1: Xếp lịch chống trùng
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number>(103);
  const [selectedDay, setSelectedDay] = useState<number>(2);
  const [selectedSession, setSelectedSession] = useState<"Sáng" | "Chiều">("Sáng");
  const [selectedRoom, setSelectedRoom] = useState<string>("A201");
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // State 2: NCKH
  const [researchList, setResearchList] = useState<ResearchWork[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Bài báo ISI/Scopus Q1");
  const [newBaseHours, setNewBaseHours] = useState(200);
  const [newAuthors, setNewAuthors] = useState<AuthorShare[]>([
    { lecturerId: 1, role: "MAIN", percent: 60 },
    { lecturerId: 3, role: "MEMBER", percent: 40 },
  ]);
  const initializedFacultyAuthors = useRef(false);

  // State 3: CVHT & Hướng dẫn SV
  const [adminClasses, setAdminClasses] = useState<AdminClass[]>([]);
  const [newNoteText, setNewNoteText] = useState<{ [key: number]: string }>({});

  const [supervisions, setSupervisions] = useState<Supervision[]>([]);

  const [searchLecturer, setSearchLecturer] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<BootstrapData>(
      `/api/bootstrap?semester=${encodeURIComponent(semester)}`,
      { signal: controller.signal }
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setProfile(data.profile);
        if (
          data.profile.role === "faculty" &&
          data.profile.lecturerId !== null &&
          !initializedFacultyAuthors.current
        ) {
          setNewAuthors([
            { lecturerId: data.profile.lecturerId, role: "MAIN", percent: 100 },
          ]);
          initializedFacultyAuthors.current = true;
        }
        setSemesters(data.semesters);
        setSemester(data.semester);
        setLecturers(data.lecturers);
        setCourses(data.courses);
        setRooms(data.rooms);
        setSchedules(data.schedules);
        setResearchList(data.researchList);
        setAdminClasses(data.adminClasses);
        setSupervisions(data.supervisions);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPageError(
          error instanceof Error ? error.message : "Không thể tải dữ liệu từ máy chủ."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [semester, reloadKey]);

  // --- LOGIC XẾP LỊCH CHỐNG TRÙNG ---
  const handleAddSchedule = async () => {
    setConflictMsg(null);
    setSuccessMsg(null);
    setRequestError(null);

    const targetCourse = courses.find((course) => course.id === selectedCourseId);
    const targetRoom = rooms.find((room) => room.code === selectedRoom);
    if (!targetCourse || !targetRoom) {
      setConflictMsg("Không tìm thấy lớp học phần hoặc phòng học.");
      return;
    }

    if (targetCourse.students > targetRoom.capacity) {
      setConflictMsg(
        `Lỗi sức chứa: Lớp ${targetCourse.code} (${targetCourse.students} SV) vượt sức chứa phòng ${targetRoom.code} (${targetRoom.capacity} chỗ).`
      );
      return;
    }

    const conflicts = schedules.filter((s) => {
      if (s.day !== selectedDay || s.session !== selectedSession) return false;
      const existingCourse = courses.find((course) => course.id === s.courseId);
      return (
        s.room === selectedRoom ||
        existingCourse?.lecturerId === targetCourse.lecturerId ||
        s.courseId === targetCourse.id
      );
    });

    if (conflicts.length > 0) {
      const c = conflicts[0];
      const existingCourse = courses.find((item) => item.id === c.courseId);
      if (!existingCourse) {
        setConflictMsg("Lịch hiện có tham chiếu đến lớp học phần không hợp lệ.");
        return;
      }
      const lecturer = lecturers.find((item) => item.id === existingCourse.lecturerId);
      const reasons = [];
      if (c.room === selectedRoom) reasons.push(`Trùng phòng ${selectedRoom}`);
      if (existingCourse.lecturerId === targetCourse.lecturerId) reasons.push(`Trùng giảng viên ${lecturer?.name ?? "đã phân công"}`);
      if (c.courseId === targetCourse.id) reasons.push(`Trùng lớp tín chỉ ${targetCourse.code}`);

      setConflictMsg(`Xung đột lịch Thứ ${selectedDay} (${selectedSession}): ${reasons.join(" & ")} (đang xếp môn ${existingCourse.name}).`);
      return;
    }

    try {
      const result = await apiRequest<{ schedules: ScheduleItem[] }>("/api/schedules", {
        method: "POST",
        body: JSON.stringify({
          semester,
          schedules: [{
        courseId: selectedCourseId,
        day: selectedDay,
        session: selectedSession,
        room: selectedRoom,
          }],
        }),
      });
      setSchedules((current) => [...current, ...result.schedules]);
      setSuccessMsg(`Đã xếp thành công lớp ${targetCourse.code} vào Thứ ${selectedDay} (${selectedSession}) - Phòng ${selectedRoom}.`);
    } catch (error) {
      setConflictMsg(error instanceof Error ? error.message : "Không thể lưu lịch.");
    }
  };

  const handleImportSchedule = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setImportMsg(null);
    setImportError(null);
    setConflictMsg(null);
    setSuccessMsg(null);

    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error("Tệp vượt quá giới hạn 10 MB.");
      }

      const fileName = file.name.toLowerCase();
      let rows: (string | number | Date | boolean | null)[][];
      if (fileName.endsWith(".csv")) {
        rows = parseCsv(await file.text());
      } else if (fileName.endsWith(".xlsx")) {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        const sheets = await readXlsxFile(file);
        rows = sheets[0]?.data ?? [];
      } else {
        throw new Error("Định dạng không được hỗ trợ. Hãy chọn tệp .csv hoặc .xlsx.");
      }

      if (rows.length < 2) {
        throw new Error("Tệp cần có dòng tiêu đề và ít nhất một dòng lịch.");
      }
      if (rows.length > 501) {
        throw new Error("Tệp chỉ được chứa tối đa 500 dòng lịch mỗi lần nhập.");
      }

      const headers = rows[0].map((value) => normalizeHeader(String(value ?? "")));
      const findColumn = (aliases: string[]) =>
        headers.findIndex((header) => aliases.some((alias) => header === alias));
      const courseCodeColumn = findColumn(["malop", "malophocphan", "mamon", "coursecode", "code"]);
      const dayColumn = findColumn(["thu", "ngay", "day"]);
      const sessionColumn = findColumn(["buoi", "ca", "session"]);
      const roomColumn = findColumn(["phong", "phonghoc", "room"]);

      if ([courseCodeColumn, dayColumn, sessionColumn, roomColumn].some((column) => column < 0)) {
        throw new Error("Thiếu cột bắt buộc. Cần có: Mã lớp, Thứ, Buổi, Phòng.");
      }

      const imported: ScheduleItem[] = [];
      const proposedSchedules = [...schedules];
      const dataRows = rows.slice(1);

      for (let index = 0; index < dataRows.length; index += 1) {
        const row = dataRows[index];
        const lineNumber = index + 2;
        const courseCode = String(row[courseCodeColumn] ?? "").trim().toLowerCase();
        const course = courses.find((item) => item.code.toLowerCase() === courseCode);
        if (!course) throw new Error(`Dòng ${lineNumber}: Không tìm thấy mã lớp "${courseCode}".`);

        const dayValue = normalizeHeader(String(row[dayColumn] ?? "")).replace(/\s/g, "");
        const dayMatch = dayValue.match(/^(?:thu)?([2-7])$/);
        if (!dayMatch) throw new Error(`Dòng ${lineNumber}: Thứ phải là số từ 2 đến 7 (ví dụ: Thứ 2).`);
        const day = Number(dayMatch[1]);

        const sessionValue = normalizeHeader(String(row[sessionColumn] ?? ""));
        const session: ScheduleItem["session"] | null = sessionValue.startsWith("sang")
          ? "Sáng"
          : sessionValue.startsWith("chieu")
            ? "Chiều"
            : null;
        if (!session) throw new Error(`Dòng ${lineNumber}: Buổi phải là "Sáng" hoặc "Chiều".`);

        const roomCode = String(row[roomColumn] ?? "").trim().toUpperCase();
        const room = rooms.find((item) => item.code.toUpperCase() === roomCode);
        if (!room) throw new Error(`Dòng ${lineNumber}: Phòng "${roomCode}" không có trong danh sách.`);
        if (course.students > room.capacity) {
          throw new Error(`Dòng ${lineNumber}: Lớp ${course.code} vượt sức chứa phòng ${room.code}.`);
        }

        const conflict = proposedSchedules.find((item) => {
          if (item.day !== day || item.session !== session) return false;
          const otherCourse = courses.find((existing) => existing.id === item.courseId);
          return (
            item.room === room.code ||
            otherCourse?.lecturerId === course.lecturerId ||
            item.courseId === course.id
          );
        });
        if (conflict) {
          const otherCourse = courses.find((item) => item.id === conflict.courseId);
          throw new Error(
            `Dòng ${lineNumber}: Lịch ${course.code} bị trùng phòng, giảng viên hoặc lớp với ${otherCourse?.code ?? "lịch đã có"} vào Thứ ${day} (${session}).`
          );
        }

        const schedule = {
          id: 0,
          courseId: course.id,
          day,
          session,
          room: room.code,
        };
        imported.push(schedule);
        proposedSchedules.push(schedule);
      }

      const saved = await apiRequest<{ schedules: ScheduleItem[] }>("/api/schedules", {
        method: "POST",
        body: JSON.stringify({ semester, schedules: imported }),
      });
      setSchedules((current) => [...current, ...saved.schedules]);
      setImportMsg(`Đã nhập ${saved.schedules.length} lịch học.`);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Không thể đọc tệp lịch. Hãy kiểm tra định dạng và nội dung."
      );
    }
  };

  const handleDownloadScheduleTemplate = () => {
    const csv = "\uFEFFMã lớp,Thứ,Buổi,Phòng\r\nIT2030-02,2,Sáng,A201\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mau_lich_giang_day.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteSchedule = async (id: number) => {
    setRequestError(null);
    try {
      await apiRequest<{ deleted: boolean }>(`/api/schedules?id=${id}`, {
        method: "DELETE",
      });
      setSchedules((current) => current.filter((schedule) => schedule.id !== id));
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Không thể xóa lịch.");
    }
  };

  // --- LOGIC KÊ KHAI NCKH & CHIA TỶ LỆ ---
  const totalAuthorPercent = newAuthors.reduce((acc, item) => acc + Number(item.percent || 0), 0);

  const handleAddResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || Math.abs(totalAuthorPercent - 100) > 0.01) return;

    setRequestError(null);
    try {
      const result = await apiRequest<{ research: ResearchWork }>("/api/research", {
        method: "POST",
        body: JSON.stringify({
          semester,
          title: newTitle,
          category: newCategory,
          baseHours: Number(newBaseHours),
          authors: newAuthors,
        }),
      });
      setResearchList((current) => [result.research, ...current]);
      setNewTitle("");
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Không thể lưu công trình.");
    }
  };

  const handleDeleteResearch = async (id: number) => {
    setRequestError(null);
    try {
      await apiRequest<{ deleted: boolean }>(`/api/research?id=${id}`, {
        method: "DELETE",
      });
      setResearchList((current) => current.filter((work) => work.id !== id));
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Không thể xóa công trình.");
    }
  };

  const handleApproveResearch = async (id: number) => {
    setRequestError(null);
    try {
      await apiRequest<{ id: number; status: "APPROVED" }>(
        `/api/research?id=${id}`,
        { method: "PATCH", body: JSON.stringify({ status: "APPROVED" }) }
      );
      setResearchList((current) =>
        current.map((work) => work.id === id ? { ...work, status: "APPROVED" } : work)
      );
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Không thể duyệt công trình.");
    }
  };

  const handleAddAuthorRow = () => {
    setNewAuthors([...newAuthors, { lecturerId: 2, role: "MEMBER", percent: 0 }]);
  };

  const handleUpdateAuthor = (index: number, field: keyof AuthorShare, value: string | number) => {
    const updated = [...newAuthors];
    if (field === "lecturerId") {
      updated[index] = { ...updated[index], lecturerId: Number(value) };
    } else if (field === "percent") {
      updated[index] = { ...updated[index], percent: Number(value) };
    } else {
      updated[index] = { ...updated[index], role: value as Role };
    }
    setNewAuthors(updated);
  };

  const handleRemoveAuthor = (index: number) => {
    if (newAuthors.length <= 1) return;
    setNewAuthors(newAuthors.filter((_, i) => i !== index));
  };

  // --- LOGIC CVHT ---
  const handleAddClassNote = async (classId: number) => {
    const text = (newNoteText[classId] || "").trim();
    if (!text) return;
    setRequestError(null);
    try {
      const result = await apiRequest<{ note: string }>(
        `/api/classes/${classId}/notes`,
        {
          method: "POST",
          body: JSON.stringify({ text }),
        }
      );
      setAdminClasses((current) =>
        current.map((item) =>
          item.id === classId
            ? { ...item, notes: [result.note, ...item.notes] }
            : item
        )
      );
      setNewNoteText((current) => ({ ...current, [classId]: "" }));
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Không thể lưu ghi chú.");
    }
  };

  // --- TÍNH TOÁN TỔNG HỢP GIỜ CHUẨN ---
  const lecturerStats = useMemo(() => {
    return lecturers.map((lec) => {
      // Giờ giảng dạy từ các lớp học phần
      const teachingHours = courses.filter((c) => c.lecturerId === lec.id).reduce(
        (sum, c) => sum + c.periods * c.coeff,
        0
      );

      // Giờ hướng dẫn SV (quy đổi vào giờ giảng dạy)
      const lecSupervisions = supervisions.filter((s) => s.lecturerId === lec.id);
      const supervisionHours = lecSupervisions.reduce((sum, s) => sum + s.hours, 0);

      // Giờ NCKH được chia theo tỷ lệ %
      const researchHours = researchList.reduce((sum, work) => {
        if (work.status !== "APPROVED") return sum;
        const share = work.authors.find((a) => a.lecturerId === lec.id);
        return share ? sum + (work.baseHours * share.percent) / 100 : sum;
      }, 0);

      const totalTeaching = Math.round((teachingHours + supervisionHours) * 10) / 10;
const totalResearch = Math.round(researchHours * 10) / 10;
const teachingBalance = Math.round((totalTeaching - lec.normTeaching) * 10) / 10;
const researchBalance = Math.round((totalResearch - lec.normResearch) * 10) / 10;
return {
...lec,
teachingHours: Math.round(teachingHours * 10) / 10,
supervisionHours,
totalTeaching,
totalResearch,
teachingBalance,
researchBalance,
studentCount: lecSupervisions.length,
};
});
}, [lecturers, courses, researchList, supervisions]);
  // --- XUẤT BÁO CÁO CSV ---
  const handleExportCSV = () => {
    const headers = [
      "Mã GV",
      "Họ tên",
      "Chức danh",
      "Định mức GD",
      "Thực hiện GD",
      "Vượt/Thiếu GD",
      "Định mức NCKH",
      "Thực hiện NCKH",
      "Vượt/Thiếu NCKH",
    ];
    const exportStats =
      profile?.role === "admin"
        ? lecturerStats
        : lecturerStats.filter((item) => item.id === profile?.lecturerId);
    const rows = exportStats.map((s) => [
      s.code,
      s.name,
      s.rank,
      s.normTeaching,
      s.totalTeaching,
      s.teachingBalance,
      s.normResearch,
      s.totalResearch,
      s.researchBalance,
    ]);
    const escapeCsv = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
    const csvContent =
      "\uFEFF" +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `Bao_cao_gio_chuan_${semester.replace(/\s+/g, "_")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredStats = lecturerStats.filter(
    (l) =>
      l.name.toLowerCase().includes(searchLecturer.toLowerCase()) ||
      l.code.toLowerCase().includes(searchLecturer.toLowerCase())
  );
  const visibleLecturerStats =
    profile?.role === "admin"
      ? lecturerStats
      : lecturerStats.filter((item) => item.id === profile?.lecturerId);
  const visibleStats = visibleLecturerStats.filter((item) =>
    filteredStats.some((filtered) => filtered.id === item.id)
  );
  const canManageSchedule = profile?.role === "admin";
  const canSubmitResearch = profile?.role === "admin" || profile?.role === "faculty";
  const canManageClassNotes = profile?.role === "admin" || profile?.role === "advisor";

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Image
              src="/vpu-logo.png"
              alt="Logo Trường Đại học Victoria Thái Bình Dương"
              width={64}
              height={58}
              className="h-12 w-14 shrink-0 object-contain"
              priority
            />
            <div>
              <h1 className="text-sm font-bold leading-tight sm:text-base lg:text-lg">
                Trường Đại học Victoria Thái Bình Dương
              </h1>
              <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
                Khoa Hàng không và Công nghệ ứng dụng • Quản lý giảng viên
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={semester}
              onChange={(e) => {
                setPageError(null);
                setIsLoading(true);
                setSemester(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {semesters.map((item) => (
                <option key={item.id} value={item.name}>{item.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Xuất CSV</span>
            </button>
            <>
                {profile && <span className="hidden text-xs text-slate-500 xl:inline">
                  {profile.fullName} · {profile.role}
                </span>}
                <button
                  type="button"
                  aria-label="Đăng xuất"
                  onClick={async () => {
                    const { error } = await createSupabaseBrowserClient().auth.signOut();
                    if (error) {
                      setRequestError(error.message);
                      return;
                    }
                    router.replace("/login");
                    router.refresh();
                  }}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                >
                  <LogOut className="h-4 w-4" />
                </button>
            </>
          </div>
        </div>
      </header>

      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] overflow-x-auto px-3 lg:px-6">
          {[
            { id: "dashboard", label: "Tổng quan", icon: LayoutDashboard },
            { id: "schedule", label: "Xếp lịch giảng dạy", icon: Calendar },
            { id: "research", label: "Kê khai NCKH", icon: BookOpen },
            { id: "advising", label: "CVHT & Hướng dẫn SV", icon: Users },
            { id: "stats", label: "Tổng hợp giờ chuẩn", icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3.5 text-sm font-semibold transition ${
                  isActive
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="mx-auto max-w-[1440px] px-5 py-6 lg:px-8">
        {pageError && (
          <div role="alert" className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span>{pageError}</span>
            <button
              type="button"
              onClick={() => {
                setPageError(null);
                setIsLoading(true);
                setReloadKey((current) => current + 1);
              }}
              className="shrink-0 font-semibold underline"
            >
              Thử lại
            </button>
          </div>
        )}
        {requestError && (
          <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {requestError}
          </div>
        )}
        {isLoading && !pageError && (
          <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
            Đang tải dữ liệu...
          </p>
        )}
        {!isLoading && !pageError && activeTab === "dashboard" && (
          <section className="space-y-6">
            <div>
              <p className="text-sm font-medium text-blue-700">{semester}</p>
              <h2 className="mt-1 text-2xl font-bold">Tổng quan khoa</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Giảng viên", value: lecturers.length, icon: Users, color: "text-blue-700 bg-blue-50" },
                { label: "Lớp tín chỉ", value: courses.length, icon: BookOpen, color: "text-violet-700 bg-violet-50" },
                { label: "Công trình NCKH", value: researchList.length, icon: FileText, color: "text-emerald-700 bg-emerald-50" },
                { label: "Lịch đã xếp", value: schedules.length, icon: Calendar, color: "text-amber-700 bg-amber-50" },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-slate-500">{stat.label}</p>
                      <p className="mt-2 text-3xl font-bold">{stat.value}</p>
                    </div>
                    <div className={`grid h-11 w-11 place-items-center rounded-xl ${stat.color}`}>
                      <stat.icon className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-bold">Hiệu suất giờ chuẩn</h3>
                  <button type="button" onClick={() => setActiveTab("stats")} className="text-sm font-semibold text-blue-700">
                    Xem chi tiết
                  </button>
                </div>
                <div className="space-y-4">
                  {visibleLecturerStats.map((lecturer) => {
                    const progress = Math.min((lecturer.totalTeaching / lecturer.normTeaching) * 100, 100);
                    return (
                      <div key={lecturer.id}>
                        <div className="mb-1.5 flex justify-between text-sm">
                          <span className="font-medium">{lecturer.name}</span>
                          <span className="text-slate-500">{lecturer.totalTeaching}/{lecturer.normTeaching} giờ GD</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-4 font-bold">Lưu ý cần xử lý</h3>
                <div className="space-y-3">
                  {visibleLecturerStats
                    .filter((lecturer) => lecturer.teachingBalance < 0)
                    .map((lecturer) => (
                      <div key={lecturer.id} className="flex gap-3 rounded-xl border border-amber-100 bg-amber-50 p-3">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                        <div>
                          <p className="text-sm font-semibold">{lecturer.name}</p>
                          <p className="mt-1 text-xs text-slate-600">
                            Thiếu {Math.abs(lecturer.teachingBalance)} giờ giảng dạy
                          </p>
                        </div>
                      </div>
                    ))}
                  {visibleLecturerStats.every((lecturer) => lecturer.teachingBalance >= 0) && (
                    <div className="flex gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                      <p className="text-sm text-emerald-800">Tất cả giảng viên đã đạt định mức giảng dạy.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {!isLoading && !pageError && activeTab === "schedule" && (
          <section className={`grid gap-6 ${canManageSchedule ? "lg:grid-cols-[360px_1fr]" : "grid-cols-1"}`}>
            {canManageSchedule && <div className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">Thêm lịch giảng dạy</h2>
              <div className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Lớp tín chỉ</span>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.code} - {course.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Thứ</span>
                    <select
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    >
                      {[2, 3, 4, 5, 6, 7].map((day) => (
                        <option key={day} value={day}>Thứ {day}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Buổi</span>
                    <select
                      value={selectedSession}
                      onChange={(e) => setSelectedSession(e.target.value as "Sáng" | "Chiều")}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    >
                      <option>Sáng</option>
                      <option>Chiều</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700">Phòng học</span>
                  <select
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    {rooms.map((room) => (
                      <option key={room.code} value={room.code}>
                        {room.code} - {room.capacity} chỗ
                      </option>
                    ))}
                  </select>
                </label>
                {conflictMsg && (
                  <div className="flex gap-2 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {conflictMsg}
                  </div>
                )}
                {successMsg && (
                  <div className="flex gap-2 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {successMsg}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleAddSchedule}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  Xếp lịch
                </button>
              </div>
            </div>}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-bold">Thời khóa biểu dự kiến</h2>
                {canManageSchedule && <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadScheduleTemplate}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Tải mẫu CSV
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                    <Download className="h-4 w-4" />
                    Nhập CSV / Excel
                    <input
                      type="file"
                      accept=".csv,.xlsx"
                      onChange={handleImportSchedule}
                      className="sr-only"
                    />
                  </label>
                </div>}
              </div>
              {canManageSchedule && <div className="space-y-2 border-b border-slate-100 px-5 py-3 text-xs">
                <p className="text-slate-500">
                  Cột bắt buộc: <strong>Mã lớp, Thứ (2–7), Buổi (Sáng/Chiều), Phòng</strong>. Chỉ nhận lớp và phòng đã khai báo.
                </p>
                {importMsg && <p role="status" className="font-semibold text-emerald-700">{importMsg}</p>}
                {importError && <p role="alert" className="font-semibold text-red-700">{importError}</p>}
              </div>}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Thời gian</th>
                      <th className="px-5 py-3 font-medium">Lớp học phần</th>
                      <th className="px-5 py-3 font-medium">Giảng viên</th>
                      <th className="px-5 py-3 font-medium">Phòng</th>
                      {canManageSchedule && <th className="px-5 py-3"></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedules.map((item) => {
                      const course = courses.find((c) => c.id === item.courseId);
                      const lecturer = lecturers.find((l) => l.id === course?.lecturerId);
                      return (
                        <tr key={item.id}>
                          <td className="px-5 py-4">
                            <span className="font-semibold">Thứ {item.day}</span>
                            <span className="ml-2 text-slate-500">{item.session}</span>
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold">{course?.code}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{course?.name}</p>
                          </td>
                          <td className="px-5 py-4">{lecturer?.name}</td>
                          <td className="px-5 py-4"><span className="rounded-md bg-slate-100 px-2 py-1 font-medium">{item.room}</span></td>
                          {canManageSchedule && <td className="px-5 py-4">
                            <button
                              type="button"
                              aria-label={`Xóa lịch ${course?.code}`}
                              onClick={() => void handleDeleteSchedule(item.id)}
                              className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {!isLoading && !pageError && activeTab === "research" && (
          <section className={`grid gap-6 ${canSubmitResearch ? "lg:grid-cols-[380px_1fr]" : ""}`}>
            {canSubmitResearch && <form
              onSubmit={handleAddResearch}
              className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-bold">Kê khai công trình</h2>
              <div className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Tên công trình</span>
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    placeholder="Nhập tên bài báo hoặc đề tài"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Loại công trình</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  >
                    <option>Bài báo ISI/Scopus Q1</option>
                    <option>Bài báo ISI/Scopus Q2</option>
                    <option>Đề tài cấp cơ sở</option>
                    <option>Đề tài cấp bộ</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">Giờ quy đổi cơ sở</span>
                  <input
                    type="number"
                    min="0"
                    value={newBaseHours}
                    onChange={(e) => setNewBaseHours(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                  />
                </label>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Tác giả</span>
                    <span className={`text-xs font-bold ${Math.abs(totalAuthorPercent - 100) < 0.01 ? "text-emerald-600" : "text-red-600"}`}>
                      Tổng {totalAuthorPercent}%
                    </span>
                  </div>
                  {newAuthors.map((author, index) => (
                    <div key={index} className="grid grid-cols-[1fr_100px_64px_32px] gap-2">
                      <select
                        value={author.lecturerId}
                        onChange={(e) => handleUpdateAuthor(index, "lecturerId", e.target.value)}
                        className="min-w-0 rounded-lg border border-slate-200 px-2 py-2 text-xs"
                      >
                        {lecturers.map((lecturer) => (
                          <option key={lecturer.id} value={lecturer.id}>{lecturer.name}</option>
                        ))}
                      </select>
                      <select
                        value={author.role}
                        onChange={(e) => handleUpdateAuthor(index, "role", e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-2 text-xs"
                      >
                        <option value="MAIN">Trưởng nhóm</option>
                        <option value="CORRESPONDING">Liên hệ</option>
                        <option value="MEMBER">Thành viên</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={author.percent}
                        onChange={(e) => handleUpdateAuthor(index, "percent", e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveAuthor(index)}
                        disabled={newAuthors.length <= 1}
                        className="grid place-items-center text-slate-400 hover:text-red-600 disabled:opacity-30"
                        aria-label="Xóa tác giả"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={handleAddAuthorRow} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                    <Plus className="h-3 w-3" /> Thêm tác giả
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={!newTitle.trim() || Math.abs(totalAuthorPercent - 100) > 0.01}
                  className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Lưu công trình
                </button>
              </div>
            </form>}

            <div className="space-y-3">
              {researchList.map((work) => (
                <article key={work.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                          {work.status === "APPROVED" ? "Đã duyệt" : "Chờ duyệt"}
                        </span>
                        <span className="text-xs text-slate-500">{work.category}</span>
                      </div>
                      <h3 className="font-bold">{work.title}</h3>
                      <p className="mt-1 text-sm text-slate-500">{work.baseHours} giờ quy đổi</p>
                    </div>
                    {profile?.role === "admin" && (
                      <div className="flex items-center gap-1">
                        {work.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => void handleApproveResearch(work.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Duyệt
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteResearch(work.id)}
                          className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Xóa ${work.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {work.authors.map((author) => {
                      const lecturer = lecturers.find((l) => l.id === author.lecturerId);
                      return (
                        <span key={`${work.id}-${author.lecturerId}`} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
                          {lecturer?.name} <strong>{author.percent}%</strong>
                        </span>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {!isLoading && !pageError && activeTab === "advising" && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="text-lg font-bold">Cố vấn học tập</h2>
              {adminClasses.map((adminClass) => {
                const advisor = lecturers.find((lecturer) => lecturer.id === adminClass.advisorId);
                return (
                  <article key={adminClass.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold">{adminClass.code}</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Khóa {adminClass.cohort} • {adminClass.totalStudents} sinh viên
                        </p>
                      </div>
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700">
                        CVHT: {advisor?.name}
                      </span>
                    </div>
                    <div className="mt-4 space-y-2">
                      {adminClass.notes.map((note, index) => (
                        <p key={`${adminClass.id}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                          {note}
                        </p>
                      ))}
                    </div>
                    {canManageClassNotes && <div className="mt-3 flex gap-2">
                      <input
                        value={newNoteText[adminClass.id] || ""}
                        onChange={(e) =>
                          setNewNoteText({ ...newNoteText, [adminClass.id]: e.target.value })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddClassNote(adminClass.id);
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                        placeholder="Thêm ghi chú sinh hoạt..."
                      />
                      <button
                        type="button"
                        onClick={() => handleAddClassNote(adminClass.id)}
                        className="rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white"
                      >
                        Thêm
                      </button>
                    </div>}
                  </article>
                );
              })}
            </div>

            <div className="space-y-4">
              <h2 className="text-lg font-bold">Hướng dẫn sinh viên</h2>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="divide-y divide-slate-100">
                  {supervisions.map((item) => {
                    const lecturer = lecturers.find((l) => l.id === item.lecturerId);
                    return (
                      <article key={item.id} className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold">{item.studentName}</h3>
                              <span className="text-xs text-slate-500">{item.studentCode}</span>
                            </div>
                            <p className="mt-1 text-sm text-slate-600">{item.topic}</p>
                            <p className="mt-2 text-xs text-slate-500">
                              {lecturer?.name} • {item.type}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-bold text-violet-700">
                            {item.hours} giờ
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {!isLoading && !pageError && activeTab === "stats" && (
          <section className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-blue-700">{semester}</p>
                <h2 className="mt-1 text-2xl font-bold">Tổng hợp giờ chuẩn</h2>
              </div>
              <label className="relative block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchLecturer}
                  onChange={(e) => setSearchLecturer(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-72"
                  placeholder="Tìm giảng viên..."
                />
              </label>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Giảng viên</th>
                      <th className="px-5 py-3 text-right font-medium">Định mức GD</th>
                      <th className="px-5 py-3 text-right font-medium">Thực hiện GD</th>
                      <th className="px-5 py-3 text-right font-medium">Cân đối GD</th>
                      <th className="px-5 py-3 text-right font-medium">Định mức NCKH</th>
                      <th className="px-5 py-3 text-right font-medium">Thực hiện NCKH</th>
                      <th className="px-5 py-3 text-right font-medium">Cân đối NCKH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleStats.map((lecturer) => (
                      <tr key={lecturer.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold">{lecturer.name}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{lecturer.code} • {lecturer.rank}</p>
                        </td>
                        <td className="px-5 py-4 text-right">{lecturer.normTeaching}</td>
                        <td className="px-5 py-4 text-right font-semibold">{lecturer.totalTeaching}</td>
                        <td className="px-5 py-4 text-right">
                          <span className={`rounded-md px-2 py-1 text-xs font-bold ${lecturer.teachingBalance >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                            {lecturer.teachingBalance >= 0 ? "+" : ""}{lecturer.teachingBalance}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">{lecturer.normResearch}</td>
                        <td className="px-5 py-4 text-right font-semibold">{lecturer.totalResearch}</td>
                        <td className="px-5 py-4 text-right">
                          <span className={`rounded-md px-2 py-1 text-xs font-bold ${lecturer.researchBalance >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                            {lecturer.researchBalance >= 0 ? "+" : ""}{lecturer.researchBalance}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visibleStats.length === 0 && (
                <div className="px-5 py-12 text-center text-sm text-slate-500">
                  Không tìm thấy giảng viên phù hợp.
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
