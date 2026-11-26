"use client";

import { useEffect, useState } from "react";
import {
  clearJobHistory,
  deleteJobHistoryEntry,
  downloadCsvFromHistory,
  jobHistoryOutcomeLabel,
  loadJobHistory,
  type JobHistoryEntry,
  type JobHistoryOutcome,
} from "@/lib/job-history";

function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`}>{name}</span>
  );
}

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

type Props = {
  onOpenAnalysis: () => void;
};

export function LogLibraryView({ onOpenAnalysis }: Props) {
  const [entries, setEntries] = useState<JobHistoryEntry[]>([]);

  const refresh = () => setEntries(loadJobHistory());

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="mx-auto w-full max-w-content p-lg">
      <div className="mb-lg flex flex-wrap items-center justify-between gap-sm">
        <div>
          <h2 className="text-headline-md font-semibold">Log Library</h2>
          <p className="text-label-md text-on-surface-variant">
            Past analysis runs saved in this browser (up to 30). Includes
            completed, partial, and failed runs.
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
              onClick={() => {
                if (confirm("Clear all saved logs from this browser?")) {
                  clearJobHistory();
                  refresh();
                }
              }}
              className="rounded-xl border border-outline-variant px-md py-2 text-on-surface-variant hover:border-error hover:text-error"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-xl text-center">
          <Icon name="database" className="mb-sm text-5xl text-on-surface-variant" />
          <p className="text-label-md text-on-surface-variant">
            No saved runs yet. Run an analysis to see it here — including
            partial or failed jobs.
          </p>
        </div>
      ) : (
        <ul className="space-y-sm">
          {entries.map((entry) => {
            const outcome = resolveOutcome(entry);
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
                  {entry.csvContent ? (
                    <button
                      type="button"
                      onClick={() => downloadCsvFromHistory(entry)}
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
                    onClick={() => {
                      deleteJobHistoryEntry(entry.id);
                      refresh();
                    }}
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
