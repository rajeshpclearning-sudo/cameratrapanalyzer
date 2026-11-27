import { NextResponse } from "next/server";
import {
  clearAnalysisRuns,
  deleteAnalysisRun,
  listAnalysisRuns,
  upsertAnalysisRun,
} from "@/lib/analysis-runs";
import type { JobHistoryEntry, JobHistoryOutcome } from "@/lib/job-history";
import { canStoreCsv } from "@/lib/job-history";

export const runtime = "nodejs";

export async function GET() {
  const result = await listAnalysisRuns();
  if (result.error && result.runs.length === 0) {
    const missingTable =
      /analysis_runs|schema cache|does not exist/i.test(result.error) ||
      /Could not find the table/i.test(result.error);
    return NextResponse.json(
      {
        configured: result.configured,
        runs: [],
        error: result.error,
        needsMigration: missingTable,
      },
      { status: missingTable ? 503 : 500 },
    );
  }
  return NextResponse.json({
    configured: result.configured,
    runs: result.runs,
    error: result.error,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<JobHistoryEntry>;
    const id = (body.id ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    let csvContent = body.csvContent;
    if (csvContent && !canStoreCsv(csvContent)) {
      csvContent = undefined;
    }

    const outcome = body.outcome;
    const entry: JobHistoryEntry = {
      id,
      completedAt:
        typeof body.completedAt === "number" ? body.completedAt : Date.now(),
      downloadFilename: body.downloadFilename?.trim() || "CTA.csv",
      total: Number(body.total) || 0,
      done: Number(body.done) || 0,
      errors: Number(body.errors) || 0,
      skipped: Number(body.skipped) || 0,
      llmCalls: Number(body.llmCalls) || 0,
      burstCopied: Number(body.burstCopied) || 0,
      burstInferred: Number(body.burstInferred) || 0,
      outcome: (["completed", "partial", "failed"].includes(outcome ?? "")
        ? outcome
        : "completed") as JobHistoryOutcome,
      csvContent,
    };

    const result = await upsertAnalysisRun(entry);
    if (!result.configured) {
      return NextResponse.json(
        { ok: false, configured: false, error: "Supabase not configured" },
        { status: 503 },
      );
    }
    if (!result.ok) {
      const missingTable =
        result.error &&
        (/analysis_runs|schema cache|does not exist/i.test(result.error) ||
          /Could not find the table/i.test(result.error));
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          error: result.error,
          needsMigration: missingTable,
        },
        { status: missingTable ? 503 : 500 },
      );
    }
    return NextResponse.json({ ok: true, configured: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save run";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim();

    if (id) {
      const result = await deleteAnalysisRun(id);
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error ?? "Delete failed" },
          { status: 500 },
        );
      }
      return NextResponse.json({ ok: true });
    }

    const result = await clearAnalysisRuns();
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? "Clear failed" },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
