import { NextResponse, type NextRequest } from "next/server";

// Cheap gate only: real session validation happens in the layout and in every API route.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has("fm_session");

  if (!hasSession && pathname !== "/login" && !pathname.startsWith("/api/auth/login")) {
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "Vui lòng đăng nhập để tiếp tục." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|brand/).*)"],
};
