import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "Dữ liệu đăng nhập không hợp lệ." }, { status: 400 });
  }
  const username = "username" in body ? body.username : undefined;
  const password = "password" in body ? body.password : undefined;
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    !username.trim() ||
    !password
  ) {
    return Response.json(
      { error: "Vui lòng nhập tài khoản và mật khẩu." },
      { status: 400 }
    );
  }

  const normalizedUsername = username.trim();
  const configuredUsername = process.env.ADMIN_LOGIN_USERNAME?.trim() || "admin";
  let email = normalizedUsername;

  if (normalizedUsername.toLowerCase() === configuredUsername.toLowerCase()) {
    const configuredEmail = process.env.ADMIN_LOGIN_EMAIL?.trim();
    if (!configuredEmail) {
      return Response.json(
        { error: "Máy chủ chưa cấu hình email cho tài khoản quản trị." },
        { status: 503 }
      );
    }
    email = configuredEmail;
  } else if (!normalizedUsername.includes("@")) {
    return Response.json(
      { error: "Hãy dùng email hoặc tài khoản quản trị đã cấu hình." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return Response.json(
      { error: "Tài khoản hoặc mật khẩu không đúng." },
      { status: 401 }
    );
  }

  return Response.json({ success: true });
}
