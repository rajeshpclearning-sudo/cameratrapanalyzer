export type JobHistoryOutcome = "completed" | "partial" | "failed";

export type JobHistoryEntry = {
  id: string;
  completedAt: number;
  downloadFilename: string;
  total: number;
  done: number;
  errors: number;
  skipped: number;
  llmCalls: number;
  burstCopied: number;
  burstInferred?: number;
  /** How the run finished — older entries may omit this (treated as completed). */
  outcome?: JobHistoryOutcome;
  /** Stored only when CSV is small enough for localStorage */
  csvContent?: string;
};

const STORAGE_KEY = "wildeye-job-history";
const MAX_ENTRIES = 30;
const MAX_CSV_BYTES = 400_000;

export function loadJobHistory(): JobHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as JobHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveJobHistory(entry: JobHistoryEntry): void {
  if (typeof window === "undefined") return;
  const list = loadJobHistory().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  const trimmed = list.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Quota exceeded — retry without CSV payloads.
    const slim = trimmed.map(({ csvContent: _c, ...rest }) => rest);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      // Give up quietly; analysis results may still be downloadable from the session.
    }
  }
}

export function deleteJobHistoryEntry(id: string): void {
  if (typeof window === "undefined") return;
  const list = loadJobHistory().filter((e) => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function clearJobHistory(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function canStoreCsv(content: string): boolean {
  return new Blob([content]).size <= MAX_CSV_BYTES;
}

/** Classify a finished job for Log Library badges. */
export function deriveJobHistoryOutcome(input: {
  status: string;
  done: number;
  errors: number;
  total: number;
}): JobHistoryOutcome {
  const { status, done, errors, total } = input;
  if (done <= 0) return "failed";
  if (status === "cancelled" || status === "failed") return "partial";
  if (errors > 0) return "partial";
  if (total > 0 && done < total) return "partial";
  return "completed";
}

export function jobHistoryOutcomeLabel(
  outcome: JobHistoryOutcome | undefined,
): string {
  switch (outcome) {
    case "failed":
      return "Failed";
    case "partial":
      return "Partial";
    case "completed":
    default:
      return "Completed";
  }
}

export function downloadCsvFromHistory(entry: JobHistoryEntry): void {
  if (!entry.csvContent) return;
  const blob = new Blob([entry.csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = entry.downloadFilename;
  a.click();
  URL.revokeObjectURL(url);
}
