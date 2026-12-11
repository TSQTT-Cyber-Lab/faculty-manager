# Faculty Manager

Hệ thống quản lý giảng viên của Trường Đại học Victoria Thái Bình Dương: giờ chuẩn, lịch giảng dạy, nghiên cứu khoa học, cố vấn học tập và hướng dẫn sinh viên. Giao diện dùng bộ nhận diện của [tbd.edu.vn](https://tbd.edu.vn) (xanh navy `#283388`, vàng `#EABE67`, font Barlow, logo VPU).

## Công nghệ

| Lớp | Công nghệ |
| --- | --- |
| Giao diện | Next.js 16 (App Router), React 19, Tailwind CSS 4, lucide-react |
| Máy chủ | Route Handlers của Next.js, xác thực bằng phiên (cookie `httpOnly`) |
| Cơ sở dữ liệu | PostgreSQL chạy cục bộ (không phụ thuộc dịch vụ ngoài) |
| Đóng gói | Docker Compose: `app` + `db` |

## Phân cấp quản trị

Mỗi cấp chỉ được tạo, khóa/mở khóa và đặt lại mật khẩu cho tài khoản **có cấp thấp hơn**. Việc này được kiểm tra ở máy chủ, không chỉ ẩn nút trên giao diện.

| Cấp | Vai trò | Quyền chính |
| --- | --- | --- |
| 3 | `super_admin` – Quản trị hệ thống | Mọi quyền của quản trị khoa, tạo tài khoản quản trị khoa |
| 2 | `admin` – Quản trị khoa | Quản lý danh mục (học kỳ, giảng viên, lớp học phần, phòng học), xếp lịch, phê duyệt công trình, xem toàn bộ báo cáo, tạo tài khoản cố vấn/giảng viên |
| 1 | `advisor` – Cố vấn học tập | Xem lịch, ghi chú cho lớp mình cố vấn, xem giờ chuẩn của mình |
| 1 | `faculty` – Giảng viên | Xem lịch, kê khai công trình (chờ duyệt), xem giờ chuẩn của mình |

Bảo mật: mật khẩu băm `scrypt`; phiên lưu băm SHA-256 trong cơ sở dữ liệu; chặn đăng nhập sai quá 5 lần/15 phút; kiểm tra `Origin` với mọi yêu cầu ghi; khóa hoặc đặt lại mật khẩu sẽ đăng xuất các phiên cũ; tài khoản mới và tài khoản vừa được đặt lại mật khẩu **bắt buộc đổi mật khẩu** trước khi dùng.

## Chạy bằng Docker (khuyến nghị)

```bash
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# Sửa POSTGRES_PASSWORD và SUPER_ADMIN_PASSWORD trong .env
docker compose up -d --build
```

Mở <http://localhost:3000>. Lần chạy đầu tiên, ứng dụng tự tạo bảng và tạo tài khoản quản trị hệ thống theo `SUPER_ADMIN_USERNAME` / `SUPER_ADMIN_PASSWORD` (mặc định `admin` / `123456`, sẽ bị yêu cầu đổi ngay khi đăng nhập). Dữ liệu nằm trong volume `pgdata`.

- Mật khẩu cơ sở dữ liệu được truyền qua biến `PG*` nên có thể chứa ký tự đặc biệt như `@ : / #`.
- Đặt `SEED_DEMO_DATA=true` trước lần chạy đầu để nạp dữ liệu mẫu (giảng viên, lớp, lịch). Chỉ nạp khi cơ sở dữ liệu còn trống.
- Đặt `COOKIE_SECURE=true` khi đặt sau proxy HTTPS (Nginx, Traefik, Caddy).
- Sao lưu: `docker compose exec db pg_dump -U faculty faculty > backup.sql`.
- Cổng cơ sở dữ liệu chỉ mở trên `127.0.0.1:${DB_PORT}` (không lộ ra mạng); đổi `DB_PORT` nếu bị trùng cổng.
- Dừng, giữ dữ liệu: `docker compose stop`. Dừng và xóa toàn bộ dữ liệu: `docker compose down -v`.

## Chạy khi phát triển

Cần Node.js 22+ (phiên bản khai báo trong `.nvmrc` và `engines` của `package.json`; dùng `nvm use` nếu có nvm) và một PostgreSQL đang chạy. Có thể chỉ chạy cơ sở dữ liệu bằng `docker compose up -d db` (cổng `DB_PORT`, mặc định 5432, chỉ mở trên `127.0.0.1`; đặt `POSTGRES_PASSWORD` trong `.env`).

```bash
cp .env.example .env.local   # chỉnh DATABASE_URL cho khớp PostgreSQL của bạn
                             # (dùng DB của compose: postgres://faculty:<POSTGRES_PASSWORD>@localhost:5432/faculty)
npm install
npm run dev
```

Khi khởi động, `instrumentation.ts` tự chạy các tệp trong [db/migrations](db/migrations) (mỗi tệp một lần, theo bảng `schema_migrations`), nạp dữ liệu mẫu nếu được bật và tạo tài khoản quản trị hệ thống nếu chưa có người dùng nào. Muốn đổi cấu trúc bảng, thêm tệp mới `db/migrations/002_*.sql`, không sửa tệp đã áp dụng.

Kiểm tra trước khi commit:

```bash
npm run lint
npm run build
```

## Cấu trúc thư mục

```text
app/
  login/           Đăng nhập
  (app)/           Khu vực sau đăng nhập: tổng quan, lịch, NCKH, cố vấn, báo cáo, danh mục, tài khoản
  api/             Route Handlers: auth, schedules, research, classes/[id]/notes, users, catalog/[kind]
components/        AppShell (thanh bên, chọn học kỳ), thành phần giao diện dùng chung
lib/               db, auth, phân quyền, truy vấn dữ liệu, tính giờ chuẩn, khai báo trường danh mục (catalog.ts)
db/migrations/     Cấu trúc cơ sở dữ liệu
db/demo/           Dữ liệu mẫu
public/brand/      Logo VPU (SVG)
proxy.ts           Chặn nhanh người chưa đăng nhập
```

## Quy tắc nghiệp vụ

- **Giờ giảng dạy** = tổng (số tiết × hệ số) các lớp học phần + giờ hướng dẫn sinh viên.
- **Giờ NCKH** = giờ quy đổi của công trình **đã duyệt** × tỷ lệ đóng góp của từng tác giả (tổng 100%).
- **Danh mục:** lớp học phần thuộc về một học kỳ; học kỳ, giảng viên và phòng học dùng chung. Chỉ một học kỳ được đặt là hiện hành. Không xóa được bản ghi đang được dùng (ví dụ giảng viên đang có lớp hoặc đang gắn với tài khoản). Sửa lớp đã xếp lịch bị từ chối nếu giảng viên mới trùng giờ dạy lớp khác, hoặc sĩ số mới vượt sức chứa phòng đã xếp.
- **Trang chủ** có phần giới thiệu đội ngũ giảng viên Khoa CNTT & Bán dẫn (nội dung trong `lib/team.ts`, ảnh lấy từ tbd.edu.vn).
- **Xếp lịch** từ chối khi trùng phòng, trùng giảng viên, trùng lớp trong cùng buổi, hoặc lớp vượt sức chứa phòng. Nhập hàng loạt từ CSV/XLSX (tối đa 500 dòng) là thao tác tất cả hoặc không có gì.
- Giảng viên kê khai công trình có tên mình sẽ ở trạng thái chờ duyệt; quản trị khoa ghi nhận thì được duyệt ngay.
