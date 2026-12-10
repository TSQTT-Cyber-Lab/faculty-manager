export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row extends Record<string, unknown>> = {
  Row: Row;
  Insert: Partial<Row> & Record<string, unknown>;
  Update: Partial<Row> & Record<string, unknown>;
  Relationships: [];
};

export interface SemesterRow {
  [key: string]: unknown;
  id: number;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface LecturerRow {
  [key: string]: unknown;
  id: number;
  code: string;
  name: string;
  rank: string;
  norm_teaching: number;
  norm_research: number;
  max_students: number;
  created_at: string;
}

export interface UserProfileRow {
  [key: string]: unknown;
  user_id: string;
  full_name: string;
  role: "admin" | "faculty" | "advisor";
  lecturer_id: number | null;
  created_at: string;
}

export interface RoomRow {
  [key: string]: unknown;
  code: string;
  capacity: number;
  created_at: string;
}

export interface CourseRow {
  [key: string]: unknown;
  id: number;
  semester_id: number;
  code: string;
  name: string;
  lecturer_id: number;
  students: number;
  periods: number;
  coeff: number;
  created_at: string;
}

export interface ScheduleRow {
  [key: string]: unknown;
  id: number;
  semester_id: number;
  course_id: number;
  day: number;
  session: "Sáng" | "Chiều";
  room_code: string;
  created_by: string | null;
  created_at: string;
}

export interface ResearchWorkRow {
  [key: string]: unknown;
  id: number;
  semester_id: number;
  title: string;
  category: string;
  base_hours: number;
  status: "APPROVED" | "PENDING";
  authors: Json;
  created_by: string | null;
  created_at: string;
}

export interface AdminClassRow {
  [key: string]: unknown;
  id: number;
  code: string;
  cohort: string;
  total_students: number;
  advisor_id: number;
  created_at: string;
}

export interface ClassNoteRow {
  [key: string]: unknown;
  id: number;
  class_id: number;
  body: string;
  created_by: string | null;
  created_at: string;
}

export interface SupervisionRow {
  [key: string]: unknown;
  id: number;
  lecturer_id: number;
  student_name: string;
  student_code: string;
  type: "KLTN" | "Thực tập" | "SV NCKH";
  topic: string;
  hours: number;
  created_at: string;
}

export type Database = {
  public: {
    Tables: {
      semesters: Table<SemesterRow>;
      lecturers: Table<LecturerRow>;
      user_profiles: Table<UserProfileRow>;
      rooms: Table<RoomRow>;
      courses: Table<CourseRow>;
      schedules: Table<ScheduleRow>;
      research_works: Table<ResearchWorkRow>;
      admin_classes: Table<AdminClassRow>;
      class_notes: Table<ClassNoteRow>;
      supervisions: Table<SupervisionRow>;
    };
    Views: Record<string, never>;
    Functions: {
      current_user_role: { Args: Record<string, never>; Returns: string | null };
      current_lecturer_id: { Args: Record<string, never>; Returns: number | null };
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
