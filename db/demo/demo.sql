-- Demo data, loaded once into an empty database when SEED_DEMO_DATA=true.
insert into semesters (name, is_active) values
  ('HK1 (2026-2027)', true), ('HK2 (2026-2027)', false), ('HK Hè (2026-2027)', false);

insert into lecturers (code, name, rank, norm_teaching, norm_research, max_students) values
  ('GV001', 'PGS.TS. Nguyễn Văn An', 'Phó Giáo sư', 300, 200, 10),
  ('GV002', 'TS. Trần Thị Bình', 'Giảng viên chính', 280, 160, 8),
  ('GV003', 'ThS. Lê Hoàng Cường', 'Giảng viên', 270, 120, 6),
  ('GV004', 'TS. Phạm Minh Dung', 'Giảng viên', 270, 150, 8);

insert into rooms (code, capacity) values ('A201', 60), ('A202', 90), ('LAB-01', 45);

insert into courses (semester_id, code, name, lecturer_id, students, periods, coeff) values
  (1, 'IT3010-01', 'Cấu trúc dữ liệu & Giải thuật', 1, 75, 45, 1.2),
  (1, 'IT4020-01', 'Trí tuệ nhân tạo', 2, 55, 45, 1.1),
  (1, 'IT2030-02', 'Cơ sở dữ liệu', 3, 40, 45, 1.0),
  (1, 'IT4500-01', 'Học máy nâng cao (Tiếng Anh)', 4, 35, 45, 1.5);

insert into schedules (semester_id, course_id, day, session, room_code) values
  (1, 1, 2, 'Sáng', 'A202'), (1, 2, 3, 'Chiều', 'A201');

insert into research_works (semester_id, title, category, base_hours, status, authors) values
  (1, 'Deep Learning Optimization for Medical Imaging', 'Bài báo ISI/Scopus Q1', 200, 'APPROVED',
   '[{"lecturerId":1,"role":"MAIN","percent":60},{"lecturerId":2,"role":"MEMBER","percent":40}]'::jsonb);

insert into admin_classes (code, cohort, total_students, advisor_id) values
  ('CNTT-K66A', 'K66', 48, 2), ('CNTT-K67B', 'K67', 52, 3);

insert into class_notes (class_id, body) values
  (1, 'Nhắc sinh viên hoàn tất đăng ký học phần học kỳ 1.'),
  (2, 'Lớp có 3 sinh viên cần hỗ trợ học bổng.');

insert into supervisions (lecturer_id, student_name, student_code, type, topic, hours) values
  (1, 'Nguyễn Minh Khôi', '2110001', 'KLTN', 'Nhận dạng ảnh y khoa bằng học sâu', 20),
  (2, 'Lê Thu Hà', '2110002', 'Thực tập', 'Hệ thống gợi ý học liệu', 8),
  (3, 'Trần Quốc Bảo', '2110003', 'SV NCKH', 'Tối ưu truy vấn cơ sở dữ liệu', 12);
