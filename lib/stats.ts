export interface Lecturer {
  id: number;
  code: string;
  name: string;
  rank: string;
  normTeaching: number;
  normResearch: number;
  maxStudents: number;
}

export interface Course {
  id: number;
  code: string;
  name: string;
  lecturerId: number;
  students: number;
  periods: number;
  coeff: number;
}

export interface AuthorShare {
  lecturerId: number;
  role: "MAIN" | "CORRESPONDING" | "MEMBER";
  percent: number;
}

export interface ResearchWork {
  id: number;
  title: string;
  category: string;
  baseHours: number;
  status: "APPROVED" | "PENDING";
  authors: AuthorShare[];
  createdBy: string | null;
}

export interface Supervision {
  id: number;
  lecturerId: number;
  studentName: string;
  studentCode: string;
  type: "KLTN" | "Thực tập" | "SV NCKH";
  topic: string;
  hours: number;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Workload per lecturer: teaching = periods x coefficient + supervision, research = approved works by author share. */
export function computeStats(
  lecturers: Lecturer[],
  courses: Course[],
  research: ResearchWork[],
  supervisions: Supervision[]
) {
  return lecturers.map((lecturer) => {
    const teaching = courses
      .filter((course) => course.lecturerId === lecturer.id)
      .reduce((sum, course) => sum + course.periods * course.coeff, 0);
    const own = supervisions.filter((item) => item.lecturerId === lecturer.id);
    const supervision = own.reduce((sum, item) => sum + item.hours, 0);
    const researchHours = research.reduce((sum, work) => {
      if (work.status !== "APPROVED") return sum;
      const share = work.authors.find((author) => author.lecturerId === lecturer.id);
      return share ? sum + (work.baseHours * share.percent) / 100 : sum;
    }, 0);

    const totalTeaching = round1(teaching + supervision);
    const totalResearch = round1(researchHours);
    return {
      ...lecturer,
      teachingHours: round1(teaching),
      supervisionHours: supervision,
      totalTeaching,
      totalResearch,
      teachingBalance: round1(totalTeaching - lecturer.normTeaching),
      researchBalance: round1(totalResearch - lecturer.normResearch),
      studentCount: own.length,
    };
  });
}

export type LecturerStat = ReturnType<typeof computeStats>[number];
