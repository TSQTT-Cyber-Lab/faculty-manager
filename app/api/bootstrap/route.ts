import { errorResponse, requireUser } from "@/lib/api-auth";
import type {
  AdminClassRow,
  ClassNoteRow,
  CourseRow,
  LecturerRow,
  ResearchWorkRow,
  ScheduleRow,
  SemesterRow,
  SupervisionRow,
} from "@/lib/database.types";
import { ApiError } from "@/lib/api-auth";

const formatNote = (note: ClassNoteRow) =>
  `${new Date(note.created_at).toLocaleDateString("vi-VN", { timeZone: "UTC" })}: ${note.body}`;

export async function GET(request: Request) {
  try {
    const { supabase, profile } = await requireUser();
    const requestedSemester = new URL(request.url).searchParams.get("semester");
    const [
      semestersResult,
      lecturersResult,
      coursesResult,
      roomsResult,
      schedulesResult,
      researchResult,
      classesResult,
      notesResult,
      supervisionsResult,
    ] = await Promise.all([
      supabase.from("semesters").select("*").order("id"),
      supabase.from("lecturers").select("*").order("id"),
      supabase.from("courses").select("*").order("id"),
      supabase.from("rooms").select("*").order("code"),
      supabase.from("schedules").select("*").order("day"),
      supabase.from("research_works").select("*").order("created_at", { ascending: false }),
      supabase.from("admin_classes").select("*").order("code"),
      supabase.from("class_notes").select("*").order("created_at", { ascending: false }),
      supabase.from("supervisions").select("*").order("id"),
    ]);

    const results = [
      semestersResult,
      lecturersResult,
      coursesResult,
      roomsResult,
      schedulesResult,
      researchResult,
      classesResult,
      notesResult,
      supervisionsResult,
    ];
    const queryError = results.find((result) => result.error)?.error;
    if (queryError) {
      throw new ApiError(`Không thể tải dữ liệu: ${queryError.message}`, 500);
    }
    if (!roomsResult.data) {
      throw new ApiError("Không thể tải danh sách phòng học.", 500);
    }

    const semesters = semestersResult.data as SemesterRow[];
    const semester =
      semesters.find((item) => item.name === requestedSemester) ??
      semesters.find((item) => item.is_active) ??
      semesters[0];
    if (!semester) {
      throw new ApiError("Chưa có học kỳ nào trong cơ sở dữ liệu.", 503);
    }

    const lecturers = lecturersResult.data as LecturerRow[];
    const courses = (coursesResult.data as CourseRow[]).filter(
      (item) => item.semester_id === semester.id
    );
    const schedules = (schedulesResult.data as ScheduleRow[])
      .filter((item) => item.semester_id === semester.id)
      .map((item) => ({
        id: item.id,
        courseId: item.course_id,
        day: item.day,
        session: item.session,
        room: item.room_code,
      }));
    const researchList = (researchResult.data as ResearchWorkRow[])
      .filter((item) => item.semester_id === semester.id)
      .map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category,
        baseHours: Number(item.base_hours),
        status: item.status,
        authors: Array.isArray(item.authors) ? item.authors : [],
      }));
    const classes = classesResult.data as AdminClassRow[];
    const notesByClass = new Map<number, string[]>();
    for (const note of notesResult.data as ClassNoteRow[]) {
      const current = notesByClass.get(note.class_id) ?? [];
      current.push(formatNote(note));
      notesByClass.set(note.class_id, current);
    }

    return Response.json({
      profile: {
        fullName: profile.full_name,
        role: profile.role,
        lecturerId: profile.lecturer_id,
      },
      semester: semester.name,
      semesters: semesters.map(({ id, name }) => ({ id, name })),
      lecturers: lecturers.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        rank: item.rank,
        normTeaching: Number(item.norm_teaching),
        normResearch: Number(item.norm_research),
        maxStudents: item.max_students,
      })),
      courses: courses.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        lecturerId: item.lecturer_id,
        students: item.students,
        periods: Number(item.periods),
        coeff: Number(item.coeff),
      })),
      rooms: roomsResult.data.map((item) => ({
        code: item.code,
        capacity: item.capacity,
      })),
      schedules,
      researchList,
      adminClasses: classes.map((item) => ({
        id: item.id,
        code: item.code,
        cohort: item.cohort,
        totalStudents: item.total_students,
        advisorId: item.advisor_id,
        notes: notesByClass.get(item.id) ?? [],
      })),
      supervisions: (supervisionsResult.data as SupervisionRow[])
        .filter((item) => profile.role === "admin" || item.lecturer_id === profile.lecturer_id)
        .map((item) => ({
          id: item.id,
          lecturerId: item.lecturer_id,
          studentName: item.student_name,
          studentCode: item.student_code,
          type: item.type,
          topic: item.topic,
          hours: Number(item.hours),
        })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
