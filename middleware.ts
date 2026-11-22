import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  isAccessGateConfigured,
  isAccessGateRequired,
  verifySessionToken,
} from "@/lib/access-auth";

function isPublicPath(pathname: string): boolean {
  if (pathname === "/login") return true;
  if (pathname === "/api/auth/login") return true;
  if (pathname === "/api/auth/logout") return true;
  if (pathname === "/api/health") return true;
  if (pathname.startsWith("/_next/")) return true;
  if (pathname === "/favicon.ico") return true;
  // Static public assets (help PDF, icons)
  if (/\.(?:png|jpg|jpeg|gif|webp|svg|ico|pdf|txt|xml)$/i.test(pathname)) {
    return true;
  }
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const required = isAccessGateRequired();
  if (!required) {
    // Local/dev with no password configured — stay open.
    return NextResponse.next();
  }

  if (!isAccessGateConfigured()) {
    // Production without password: block with clear message.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error:
            "Server misconfigured: set WILDEYE_ACCESS_USERNAME, WILDEYE_ACCESS_PASSWORD (and ideally WILDEYE_SESSION_SECRET) on Vercel Production.",
        },
        { status: 503 },
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("error", "not_configured");
    return NextResponse.redirect(url);
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const ok = await verifySessionToken(token);
  if (ok) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Unauthorized — sign in with the team password." },
      { status: 401 },
    );
  }

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Match all paths except Next internals already filtered in isPublicPath.
     * Keep matcher broad so API routes are protected.
     */
    "/((?!_next/static|_next/image).*)",
  ],
};
