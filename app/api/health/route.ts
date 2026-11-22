import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  isAccessGateRequired,
  verifySessionToken,
} from "@/lib/access-auth";
import { getLlmProviderHint, getModel } from "@/lib/llm/analyze";
import { checkSupabaseConnection, isSupabaseConfigured } from "@/lib/supabase";

export const runtime = "nodejs";

function getCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** Public: minimal uptime. Full diagnostics when signed in (or open local/dev). */
export async function GET(request: Request) {
  const token = getCookie(request, SESSION_COOKIE);
  const authed = await verifySessionToken(token);
  const showDetails = authed || !isAccessGateRequired();

  if (!showDetails) {
    return NextResponse.json({
      ok: true,
      service: "camera-trap-analyzer",
      supabaseConfigured: isSupabaseConfigured(),
    });
  }

  const supabase = await checkSupabaseConnection();
  const llm = getLlmProviderHint();

  return NextResponse.json({
    ok: true,
    service: "camera-trap-analyzer",
    llmModel: getModel(),
    llmApiKeyConfigured: llm.apiKeyConfigured,
    llmBaseUrlHost: llm.baseUrlHost,
    supabaseConfigured: isSupabaseConfigured(),
    supabase: {
      connected: supabase.ok,
      rowCount: supabase.rowCount,
      error: supabase.error,
      urlHost: supabase.urlHost,
      keyKind: supabase.keyKind,
    },
  });
}
