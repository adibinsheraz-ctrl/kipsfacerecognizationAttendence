import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Direct /login alias to /admin/login
  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  // 2. CSRF Origin Verification on state-changing API requests
  if (
    request.method === "POST" ||
    request.method === "PATCH" ||
    request.method === "DELETE" ||
    request.method === "PUT"
  ) {
    if (pathname.startsWith("/api/")) {
      const origin = request.headers.get("origin");
      const host = request.headers.get("host");
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host) {
            return NextResponse.json(
              { error: "Forbidden: Cross-site request rejected" },
              { status: 403 }
            );
          }
        } catch {
          return NextResponse.json(
            { error: "Forbidden: Invalid origin header" },
            { status: 403 }
          );
        }
      }
    }
  }

  // 3. Session Check
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // If already logged in as full admin and visiting /admin/login -> redirect to /admin
  if (pathname === "/admin/login") {
    if (session && session.scope === "admin") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    if (session && session.scope === "kiosk") {
      return NextResponse.redirect(new URL("/kiosk?unlock=1", request.url));
    }
    return NextResponse.next();
  }

  // Admin pages protection: /admin/** (excluding /admin/login)
  if (pathname.startsWith("/admin")) {
    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      const res = NextResponse.redirect(loginUrl);
      if (token) {
        res.cookies.set(SESSION_COOKIE_NAME, "", { maxAge: 0, path: "/" });
      }
      return res;
    }
    if (session.scope === "kiosk") {
      return NextResponse.redirect(new URL("/kiosk?unlock=1", request.url));
    }
  }

  // Kiosk page protection: /kiosk requires authenticated admin or kiosk session
  if (pathname === "/kiosk" || pathname.startsWith("/kiosk/")) {
    if (!session) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  // Kiosk-allowed APIs (available to both "kiosk" and "admin" scopes)
  const isKioskApi =
    pathname.startsWith("/api/attendance/mark") ||
    (pathname === "/api/settings" && request.method === "GET");

  if (isKioskApi) {
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Admin-only API routes
  const isAdminApi =
    pathname.startsWith("/api/academics") ||
    pathname.startsWith("/api/people") ||
    pathname.startsWith("/api/settings") ||
    pathname.startsWith("/api/stats") ||
    pathname.startsWith("/api/security") ||
    pathname.startsWith("/api/attendance") ||
    pathname === "/api/backup" ||
    pathname === "/api/auth/change-password";

  if (isAdminApi) {
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.scope !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Kiosk mode is locked. Unlock admin access first." },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: [
    "/admin/:path*",
    "/kiosk",
    "/kiosk/:path*",
    "/login",
    "/api/settings",
    "/api/settings/:path*",
    "/api/stats",
    "/api/stats/:path*",
    "/api/people",
    "/api/people/:path*",
    "/api/academics/:path*",
    "/api/attendance",
    "/api/attendance/:path*",
    "/api/security/:path*",
    "/api/backup",
    "/api/auth/change-password",
  ],
};
