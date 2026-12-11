/** Field definitions shared by the catalog UI and its API, so both stay in step. Pure data: safe on the client. */
export type Kind = "semesters" | "lecturers" | "courses" | "rooms";

export interface FieldDef {
  key: string; // property name in the UI row
  col: string; // database column
  label: string;
  type: "text" | "number" | "checkbox" | "lecturer";
  min?: number;
  max?: number;
  step?: number;
  /** Cannot be changed after creation (identifiers). */
  fixed?: boolean;
}

export interface KindDef {
  title: string;
  table: string;
  pk: "id" | "code";
  /** Rows belong to the selected semester. */
  scoped?: boolean;
  fields: FieldDef[];
}

export const KINDS: Record<Kind, KindDef> = {
  semesters: {
    title: "Học kỳ",
    table: "semesters",
    pk: "id",
    fields: [
      { key: "name", col: "name", label: "Tên học kỳ", type: "text" },
      { key: "isActive", col: "is_active", label: "Học kỳ hiện hành", type: "checkbox" },
    ],
  },
  lecturers: {
    title: "Giảng viên",
    table: "lecturers",
    pk: "id",
    fields: [
      { key: "code", col: "code", label: "Mã GV", type: "text" },
      { key: "name", col: "name", label: "Họ tên", type: "text" },
      { key: "rank", col: "rank", label: "Chức danh", type: "text" },
      { key: "normTeaching", col: "norm_teaching", label: "Định mức giảng dạy (giờ)", type: "number", max: 5000, step: 0.5 },
      { key: "normResearch", col: "norm_research", label: "Định mức NCKH (giờ)", type: "number", max: 5000, step: 0.5 },
      { key: "maxStudents", col: "max_students", label: "Số SV hướng dẫn tối đa", type: "number", max: 1000 },
    ],
  },
  courses: {
    title: "Lớp học phần",
    table: "courses",
    pk: "id",
    scoped: true,
    fields: [
      { key: "code", col: "code", label: "Mã lớp", type: "text" },
      { key: "name", col: "name", label: "Tên học phần", type: "text" },
      { key: "lecturerId", col: "lecturer_id", label: "Giảng viên", type: "lecturer" },
      { key: "students", col: "students", label: "Sĩ số", type: "number", max: 5000 },
      { key: "periods", col: "periods", label: "Số tiết", type: "number", max: 1000, step: 0.5 },
      { key: "coeff", col: "coeff", label: "Hệ số", type: "number", max: 20, step: 0.05 },
    ],
  },
  rooms: {
    title: "Phòng học",
    table: "rooms",
    pk: "code",
    fields: [
      { key: "code", col: "code", label: "Mã phòng", type: "text", fixed: true },
      { key: "capacity", col: "capacity", label: "Sức chứa", type: "number", min: 1, max: 5000 },
    ],
  },
};
