"use client";

import { useCallback, useEffect, useState } from "react";
import {
  clearJobHistory,
  deleteJobHistoryEntry,
  downloadCsvFromHistory,
  jobHistoryOutcomeLabel,
  loadJobHistory,
  saveJobHistory,
  type JobHistoryEntry,
  type JobHistoryOutcome,
} from "@/lib/job-history";

function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`}>{name}</span>
  );
}

type LibraryEntry = JobHistoryEntry & { hasCsv?: boolean };

function outcomeBadgeClass(outcome: JobHistoryOutcome | undefined): string {
  switch (outcome) {
    case "failed":
      return "border-error/40 bg-error/10 text-error";
    case "partial":
      return "border-amber-500/40 bg-amber-500/10 text-amber-200";
    case "completed":
    default:
      return "border-primary/40 bg-primary/10 text-primary";
  }
}

function resolveOutcome(entry: JobHistoryEntry): JobHistoryOutcome {
  if (entry.outcome) return entry.outcome;
  if (entry.done <= 0 && entry.errors > 0) return "failed";
  if (entry.errors > 0 || (entry.total > 0 && entry.done < entry.total)) {
    return "partial";
  }
  return "completed";
}

function mergeRuns(
  cloud: LibraryEntry[],
  local: JobHistoryEntry[],
): LibraryEntry[] {
  const map = new Map<string, LibraryEntry>();
  for (const entry of local) {
    map.set(entry.id, {
      ...entry,
      hasCsv: Boolean(entry.csvContent) || undefined,
    });
  }
  // Cloud wins on conflict (team source of truth).
  for (const entry of cloud) {
    const prev = map.get(entry.id);
    map.set(entry.id, {
      ...entry,
      csvContent: entry.csvContent ?? prev?.csvContent,
      hasCsv: entry.hasCsv || Boolean(entry.csvContent) || Boolean(prev?.csvContent),
    });
  }
  return [...map.values()].sort((a, b) => b.completedAt - a.completedAt);
}

type Props = {
  onOpenAnalysis: () => void;
};

export function LogLibraryView({ onOpenAnalysis }: Props) {
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloudNote, setCloudNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const local = loadJobHistory();
    try {
      const res = await fetch("/api/analysis-runs");
      const data = (await res.json()) as {
        configured?: boolean;
        runs?: LibraryEntry[];
        error?: string;
        needsMigration?: boolean;
      };

      if (!res.ok || data.error) {
        setEntries(
          local.map((e) => ({
            ...e,
            hasCsv: Boolean(e.csvContent),
          })),
        );
        if (data.needsMigration) {
          setCloudNote(
            "Cloud Log Library table is not set up yet. Run the analysis_runs SQL migration in Supabase, then redeploy. Showing this browser’s cache only.",
          );
        } else if (data.configured === false) {
          setCloudNote(
            "Supabase is not configured on the server. Showing this browser’s cache only.",
          );
        } else if (data.error) {
          setCloudNote(
            `Could not load cloud history (${data.error}). Showing this browser’s cache only.`,
          );
        } else {
          setCloudNote(null);
        }
        return;
      }

      const cloud = data.runs ?? [];
      // When cloud has data, refresh the browser cache from it (keep local CSV blobs).
      if (cloud.length > 0) {
        clearJobHistory();
        for (const run of [...cloud].reverse()) {
          const { hasCsv: _h, ...rest } = run;
          saveJobHistory(rest);
        }
        for (const loc of local) {
          if (loc.csvContent && cloud.some((c) => c.id === loc.id)) {
            saveJobHistory(loc);
          }
        }
      }

      setEntries(mergeRuns(cloud, local));
      setCloudNote(null);
    } catch {
      setEntries(
        local.map((e) => ({
          ...e,
          hasCsv: Boolean(e.csvContent),
        })),
      );
      setCloudNote(
        "Could not reach cloud history. Showing this browser’s cache only.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function removeEntry(id: string) {
    deleteJobHistoryEntry(id);
    try {
      await fetch(`/api/analysis-runs?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      /* local already removed */
    }
    await refresh();
  }

  async function clearAll() {
    if (
      !confirm(
        "Clear all saved logs for the Forest First team (cloud + this browser)?",
      )
    ) {
      return;
    }
    clearJobHistory();
    try {
      await fetch("/api/analysis-runs", { method: "DELETE" });
    } catch {
      /* local already cleared */
    }
    await refresh();
  }

  function downloadEntry(entry: LibraryEntry) {
    if (entry.csvContent) {
      downloadCsvFromHistory(entry);
      return;
    }
    if (entry.hasCsv) {
      window.location.href = `/api/analysis-runs/${encodeURIComponent(entry.id)}/download`;
    }
  }

  return (
    <div className="mx-auto w-full max-w-content p-lg">
      <div className="mb-lg flex flex-wrap items-center justify-between gap-sm">
        <div>
          <h2 className="text-headline-md font-semibold">Log Library</h2>
          <p className="text-label-md text-on-surface-variant">
            Past analysis runs for the Forest First team (saved in the cloud;
            still there after logout). Up to 50 recent runs.
          </p>
        </div>
        <div className="flex gap-xs">
          <button
            type="button"
            onClick={onOpenAnalysis}
            className="rounded-xl bg-primary px-md py-2 font-bold text-background"
          >
            New analysis
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => void clearAll()}
              className="rounded-xl border border-outline-variant px-md py-2 text-on-surface-variant hover:border-error hover:text-error"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {cloudNote && (
        <div className="mb-md rounded-xl border border-outline-variant bg-surface-container-high px-md py-sm text-label-md text-on-surface-variant">
          {cloudNote}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-xl text-center text-label-md text-on-surface-variant">
          Loading saved runs…
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-xl text-center">
          <Icon name="database" className="mb-sm text-5xl text-on-surface-variant" />
          <p className="text-label-md text-on-surface-variant">
            No saved runs yet. Finish an analysis (including partial or failed)
            to see it here after logout.
          </p>
        </div>
      ) : (
        <ul className="space-y-sm">
          {entries.map((entry) => {
            const outcome = resolveOutcome(entry);
            const canDownload = Boolean(entry.csvContent) || Boolean(entry.hasCsv);
            return (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-md rounded-xl border border-outline-variant bg-surface-container p-md"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-primary">
                      {entry.downloadFilename}
                    </p>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${outcomeBadgeClass(outcome)}`}
                    >
                      {jobHistoryOutcomeLabel(outcome)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-on-surface-variant">
                    {new Date(entry.completedAt).toLocaleString()} · {entry.done}/
                    {entry.total} ok
                    {entry.skipped > 0 && ` · ${entry.skipped} empty skipped`}
                    {entry.burstCopied > 0 &&
                      ` · ${entry.burstCopied} burst copies`}
                    {entry.errors > 0 && ` · ${entry.errors} errors`}
                  </p>
                </div>
                <div className="flex gap-xs">
                  {canDownload ? (
                    <button
                      type="button"
                      onClick={() => downloadEntry(entry)}
                      className="flex items-center gap-xs rounded-lg border border-primary px-sm py-2 text-primary hover:bg-primary/5"
                    >
                      <Icon name="download" className="text-sm" />
                      Download
                    </button>
                  ) : (
                    <span className="px-sm py-2 text-label-md text-on-surface-variant">
                      CSV too large to cache
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void removeEntry(entry.id)}
                    className="rounded-lg border border-outline-variant p-2 text-on-surface-variant hover:text-error"
                    aria-label="Delete entry"
                  >
                    <Icon name="delete" className="text-sm" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
