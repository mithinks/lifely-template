// Runs before every page and API call (except the ones listed in `matcher`).
// Sends anyone without a valid login cookie to /login. The page and the data
// routes check again themselves, so this is the first gate, not the only one.

import { NextResponse, type NextRequest } from "next/server";
import { allowed, SESSION_COOKIE } from "@/lib/session";

export function proxy(request: NextRequest) {
  if (allowed(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Everything except the login itself, Instinct's routes (they use their own
  // key), and Next's static files.
  matcher: ["/((?!login|api/login|api/instinct|_next/static|_next/image|favicon.ico).*)"],
};
