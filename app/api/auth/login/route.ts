import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  createSessionToken,
  credentialsMatch,
  isAccessGateConfigured,
  sessionCookieOptions,
} from "@/lib/access-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isAccessGateConfigured()) {
    const onVercelProd = process.env.VERCEL_ENV === "production";
    return NextResponse.json(
      {
        error: onVercelProd
          ? "Login is not configured on the server. Set WILDEYE_ACCESS_USERNAME and WILDEYE_ACCESS_PASSWORD in Vercel."
          : "No team login configured. Set WILDEYE_ACCESS_USERNAME and WILDEYE_ACCESS_PASSWORD in .env.local.",
      },
      { status: 503 },
    );
  }

  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as { username?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!(await credentialsMatch(username, password))) {
    return NextResponse.json(
      { error: "Wrong login or password" },
      { status: 401 },
    );
  }

  const token = await createSessionToken(SESSION_MAX_AGE_SEC);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(
    SESSION_COOKIE,
    token,
    sessionCookieOptions(SESSION_MAX_AGE_SEC),
  );
  return res;
}
