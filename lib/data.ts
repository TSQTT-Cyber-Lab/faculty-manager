import { isAdmin, type SessionUser } from "./auth";
import { query } from "./db";
import {
  computeStats,
  type Course,
  type Lecturer,
  type ResearchWork,
  type Supervision,
} from "./stats";

export interface ScheduleItem {
  id: number;
  courseId: number;
  day: number;
  session: "Sáng" | "Chiều";
  room: string;
}

export interface AdminClass {
  id: number;
  code: string;
  cohort: string;
  totalStudents: number;
  advisorId: number;
  notes: { id: number; body: string; createdAt: string }[];
}

export interface Semester {
  id: number;
  name: string;
  isActive: boolean;
}

/** All data a signed-in user may see for one semester. Authorization is applied here, not in the UI. */
export async function getSnapshot(user: SessionUser, requestedSemester?: string) {
  const semesters = await query<Semester>(
    `select id, name, is_active as "isActive" from semesters order by id`
  );
  const semester =
    semesters.find((item) => item.name === requestedSemester) ??
    semesters.find((item) => item.isActive) ??
    semesters[0] ??
    null;
  const semesterId = semester?.id ?? 0;
  const admin = isAdmin(user.role);
  const ownLecturer = user.lecturerId ?? -1;

  const [lecturers, courses, rooms, schedules, research, classes, supervisions] = await Promise.all([
    query<Lecturer>(
      `select id, code, name, rank, norm_teaching::float8 as "normTeaching",
              norm_research::float8 as "normResearch", max_students as "maxStudents"
         from lecturers order by code`
    ),
    query<Course>(
      `select id, code, name, lecturer_id as "lecturerId", students,
              periods::float8 as periods, coeff::float8 as coeff
         from courses where semester_id = $1 order by code`,
      [semesterId]
    ),
    query<{ code: string; capacity: number }>(`select code, capacity from rooms order by code`),
    query<ScheduleItem>(
      `select id, course_id as "courseId", day, session, room_code as room
         from schedules where semester_id = $1 order by day, session desc, room_code`,
      [semesterId]
    ),
    query<ResearchWork>(
      `select id, title, category, base_hours::float8 as "baseHours", status, authors,
              created_by as "createdBy"
         from research_works where semester_id = $1 order by created_at desc, id desc`,
      [semesterId]
    ),
    query<Omit<AdminClass, "notes">>(
      `select id, code, cohort, total_students as "totalStudents", advisor_id as "advisorId"
         from admin_classes
        where $1 or advisor_id = $2 order by code`,
      [admin, ownLecturer]
    ),
    query<Supervision>(
      `select id, lecturer_id as "lecturerId", student_name as "studentName",
              student_code as "studentCode", type, topic, hours::float8 as hours
         from supervisions where $1 or lecturer_id = $2 order by id`,
      [admin, ownLecturer]
    ),
  ]);

  const notes = classes.length
    ? await query<{ id: number; classId: number; body: string; createdAt: string }>(
        `select id, class_id as "classId", body, created_at::text as "createdAt"
           from class_notes where class_id = any($1) order by created_at desc, id desc`,
        [classes.map((item) => item.id)]
      )
    : [];
  const adminClasses: AdminClass[] = classes.map((item) => ({
    ...item,
    notes: notes.filter((note) => note.classId === item.id),
  }));

  // Stats are computed from full data, then narrowed to what this user may see.
  // Non-admins only get their own supervisions above, which is exactly what their own row needs.
  const allStats = computeStats(lecturers, courses, research, supervisions);
  const stats = admin ? allStats : allStats.filter((item) => item.id === user.lecturerId);

  return { semesters, semester, lecturers, courses, rooms, schedules, research, adminClasses, supervisions, stats };
}

export type Snapshot = Awaited<ReturnType<typeof getSnapshot>>;
