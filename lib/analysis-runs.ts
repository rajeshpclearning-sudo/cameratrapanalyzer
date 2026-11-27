import "server-only";

import {
  friendlySupabaseError,
  getSupabaseAdmin,
  isSupabaseConfigured,
} from "./supabase";
import type { JobHistoryEntry, JobHistoryOutcome } from "./job-history";

const LIST_LIMIT = 50;

type AnalysisRunRow = {
  id: string;
  completed_at: string;
  download_filename: string;
  total: number;
  done: number;
  errors: number;
  skipped: number;
  llm_calls: number;
  burst_copied: number;
  burst_inferred: number;
  outcome: string;
  has_csv?: boolean;
  csv_content?: string | null;
};

export type JobHistoryListEntry = JobHistoryEntry & {
  /** True when CSV is stored in cloud (download via API). */
  hasCsv?: boolean;
};

function rowToEntry(row: AnalysisRunRow): JobHistoryListEntry {
  const outcome = (["completed", "partial", "failed"].includes(row.outcome)
    ? row.outcome
    : "completed") as JobHistoryOutcome;
  const hasCsv =
    row.has_csv === true ||
    (typeof row.csv_content === "string" && row.csv_content.length > 0);
  return {
    id: row.id,
    completedAt: new Date(row.completed_at).getTime(),
    downloadFilename: row.download_filename || "CTA.csv",
    total: row.total ?? 0,
    done: row.done ?? 0,
    errors: row.errors ?? 0,
    skipped: row.skipped ?? 0,
    llmCalls: row.llm_calls ?? 0,
    burstCopied: row.burst_copied ?? 0,
    burstInferred: row.burst_inferred ?? 0,
    outcome,
    hasCsv,
  };
}

function entryToRow(entry: JobHistoryEntry) {
  const csv = entry.csvContent ?? null;
  return {
    id: entry.id,
    completed_at: new Date(entry.completedAt).toISOString(),
    download_filename: entry.downloadFilename || "CTA.csv",
    total: entry.total,
    done: entry.done,
    errors: entry.errors,
    skipped: entry.skipped,
    llm_calls: entry.llmCalls,
    burst_copied: entry.burstCopied,
    burst_inferred: entry.burstInferred ?? 0,
    outcome: entry.outcome ?? "completed",
    csv_content: csv,
    has_csv: Boolean(csv),
  };
}

export type AnalysisRunsListResult = {
  configured: boolean;
  runs: JobHistoryListEntry[];
  error?: string;
};

/** List newest runs (CSV body omitted; hasCsv indicates download available). */
export async function listAnalysisRuns(): Promise<AnalysisRunsListResult> {
  if (!isSupabaseConfigured()) {
    return { configured: false, runs: [] };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      configured: true,
      runs: [],
      error: "Invalid SUPABASE_URL on server",
    };
  }
  try {
    const { data, error } = await supabase
      .from("analysis_runs")
      .select(
        "id, completed_at, download_filename, total, done, errors, skipped, llm_calls, burst_copied, burst_inferred, outcome, has_csv",
      )
      .order("completed_at", { ascending: false })
      .limit(LIST_LIMIT);

    if (error) {
      return {
        configured: true,
        runs: [],
        error: friendlySupabaseError(error),
      };
    }

    const runs = ((data ?? []) as AnalysisRunRow[]).map((row) =>
      rowToEntry(row),
    );
    return { configured: true, runs };
  } catch (err) {
    return {
      configured: true,
      runs: [],
      error: friendlySupabaseError(err),
    };
  }
}

export async function upsertAnalysisRun(
  entry: JobHistoryEntry,
): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, configured: false };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      ok: false,
      configured: true,
      error: "Invalid SUPABASE_URL on server",
    };
  }
  if (!entry.id?.trim()) {
    return { ok: false, configured: true, error: "Missing run id" };
  }
  try {
    const { error } = await supabase
      .from("analysis_runs")
      .upsert(entryToRow(entry), { onConflict: "id" });
    if (error) {
      return {
        ok: false,
        configured: true,
        error: friendlySupabaseError(error),
      };
    }
    return { ok: true, configured: true };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: friendlySupabaseError(err),
    };
  }
}

export async function deleteAnalysisRun(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase not configured" };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { ok: false, error: "Invalid SUPABASE_URL on server" };
  }
  try {
    const { error } = await supabase.from("analysis_runs").delete().eq("id", id);
    if (error) return { ok: false, error: friendlySupabaseError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: friendlySupabaseError(err) };
  }
}

export async function clearAnalysisRuns(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase not configured" };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { ok: false, error: "Invalid SUPABASE_URL on server" };
  }
  try {
    // Delete all rows (neq filter matches every non-empty id).
    const { error } = await supabase
      .from("analysis_runs")
      .delete()
      .neq("id", "");
    if (error) return { ok: false, error: friendlySupabaseError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: friendlySupabaseError(err) };
  }
}

export async function getAnalysisRunCsv(
  id: string,
): Promise<{ csv?: string; filename?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase not configured" };
  }
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { error: "Invalid SUPABASE_URL on server" };
  }
  try {
    const { data, error } = await supabase
      .from("analysis_runs")
      .select("download_filename, csv_content")
      .eq("id", id)
      .maybeSingle();
    if (error) return { error: friendlySupabaseError(error) };
    if (!data?.csv_content) {
      return { error: "CSV not cached for this run" };
    }
    return {
      csv: data.csv_content as string,
      filename: (data.download_filename as string) || "CTA.csv",
    };
  } catch (err) {
    return { error: friendlySupabaseError(err) };
  }
}
