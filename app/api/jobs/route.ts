import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createJob, deleteOldJobs, getJob } from "@/lib/jobs-store";
import type { FileJobState, JobPollResponse } from "@/lib/types";
import { defaultCsvFilename, filenameFromUpload } from "@/lib/csv";
import { isAcceptedImage } from "@/lib/image-accept";
import { checkJobRateLimit, JOB_RATE_LIMIT } from "@/lib/job-rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILES = 50;
/** Per-image upload cap (bytes). */
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function initialFileStates(names: string[]): FileJobState[] {
  return names.map((name) => ({ name, status: "pending" }));
}

function jobToPollResponse(jobId: string): JobPollResponse | null {
  const job = getJob(jobId);
  if (!job) return null;

  const terminal =
    job.status === "completed" ||
    job.status === "failed" ||
    job.status === "cancelled";

  return {
    jobId: job.id,
    status: job.status,
    total: job.total,
    completed: job.completed,
    files: job.files,
    errors: job.errors,
    csvReady:
      (job.status === "completed" || job.status === "cancelled") &&
      !!job.csvContent,
    downloadFilename: job.downloadFilename,
    stats: job.stats,
    supabase: job.supabase,
    ...(terminal && job.csvContent ? { csvContent: job.csvContent } : {}),
  };
}

export async function POST(request: Request) {
  try {
    return await handlePost(request);
  } catch (err) {
    console.error("[POST /api/jobs]", err);
    const message =
      err instanceof Error ? err.message : "Failed to start analysis job";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePost(request: Request) {
  deleteOldJobs();

  const rate = checkJobRateLimit(request);
  if (!rate.ok) {
    return NextResponse.json(
      {
        error: `Too many analysis jobs from this network (max ${JOB_RATE_LIMIT.maxJobs} per hour). Try again in about ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  if (!process.env.OPENAI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server" },
      { status: 500 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const fileEntries = formData.getAll("files");
  if (fileEntries.length === 0) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }
  if (fileEntries.length > MAX_FILES) {
    return NextResponse.json(
      { error: `Maximum ${MAX_FILES} files per batch` },
      { status: 400 },
    );
  }

  /** Optional map of photo_name → { date, timestamp } from client EXIF (before shrink). */
  let dateOverrides: Record<string, { date: string; timestamp: string }> = {};
  const exifRaw = formData.get("exifOverrides");
  if (typeof exifRaw === "string" && exifRaw.trim()) {
    try {
      const parsed = JSON.parse(exifRaw) as Record<
        string,
        { date?: string; timestamp?: string }
      >;
      for (const [name, v] of Object.entries(parsed ?? {})) {
        if (v?.date?.trim() && v?.timestamp?.trim()) {
          dateOverrides[name] = {
            date: v.date.trim(),
            timestamp: v.timestamp.trim(),
          };
        }
      }
    } catch {
      dateOverrides = {};
    }
  }

  /** Optional map of photo_name → trap folder name (SourceFile / Senna / year / nights). */
  let folderByPhoto: Record<string, string> = {};
  const folderRaw = formData.get("folderOverrides");
  if (typeof folderRaw === "string" && folderRaw.trim()) {
    try {
      const parsed = JSON.parse(folderRaw) as Record<string, string>;
      for (const [name, folder] of Object.entries(parsed ?? {})) {
        if (typeof folder === "string" && folder.trim()) {
          folderByPhoto[name] = folder.trim();
        }
      }
    } catch {
      folderByPhoto = {};
    }
  }
  const sharedFolder =
    typeof formData.get("trapFolderName") === "string"
      ? String(formData.get("trapFolderName")).trim()
      : "";

  const files: {
    buffer: Buffer;
    name: string;
    mime: string;
    lastModified: number;
    dateOverride?: { date: string; timestamp: string };
    trapFolderName?: string;
  }[] = [];

  for (const entry of fileEntries) {
    // Node/undici may give File or Blob depending on runtime.
    if (!(entry instanceof Blob)) continue;
    const buffer = Buffer.from(await entry.arrayBuffer());
    if (buffer.length === 0) {
      const emptyName = entry instanceof File ? entry.name : "unknown.jpg";
      return NextResponse.json(
        {
          error: `Photo "${emptyName}" arrived empty. On iPhone, open the file in Drive once, then pick it again.`,
        },
        { status: 400 },
      );
    }
    if (buffer.length > MAX_FILE_BYTES) {
      const bigName = entry instanceof File ? entry.name : "unknown.jpg";
      return NextResponse.json(
        {
          error: `Photo "${bigName}" is larger than ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB. Shrink it or split the batch.`,
        },
        { status: 400 },
      );
    }
    const name = (entry instanceof File && entry.name) || "unknown.jpg";
    const mime =
      (entry instanceof File && entry.type) ||
      entry.type ||
      "application/octet-stream";

    if (!isAcceptedImage(mime, name)) {
      return NextResponse.json(
        { error: `Unsupported image: ${name}` },
        { status: 400 },
      );
    }

    files.push({
      buffer,
      name,
      mime,
      lastModified:
        entry instanceof File && entry.lastModified
          ? entry.lastModified
          : Date.now(),
      dateOverride: dateOverrides[name],
      trapFolderName: folderByPhoto[name] || sharedFolder || undefined,
    });
  }

  if (files.length === 0) {
    return NextResponse.json({ error: "No valid image files" }, { status: 400 });
  }

  let existingCsvBuffer: Buffer | undefined;
  let existingCsvName: string | undefined;
  const csvEntry = formData.get("existingCsv");
  if (csvEntry instanceof Blob && csvEntry.size > 0) {
    existingCsvBuffer = Buffer.from(await csvEntry.arrayBuffer());
    existingCsvName =
      csvEntry instanceof File && csvEntry.name
        ? csvEntry.name
        : defaultCsvFilename();
  }

  const jobId = randomUUID();
  const names = files.map((f) => f.name);

  createJob({
    id: jobId,
    status: "queued",
    total: files.length,
    completed: 0,
    files: initialFileStates(names),
    errors: [],
    downloadFilename: existingCsvName
      ? filenameFromUpload(existingCsvName)
      : defaultCsvFilename(),
    createdAt: Date.now(),
  });

  const { runBatch, startBatch } = await import("@/lib/batch");
  const batchInput = {
    jobId,
    files,
    existingCsvBuffer,
    existingCsvName,
  };

  // Vercel serverless: finish the batch in this request so polling another
  // instance does not 404 with "session expired".
  if (process.env.VERCEL) {
    await runBatch(batchInput);
    const body = jobToPollResponse(jobId);
    if (!body) {
      return NextResponse.json(
        { error: "Job finished but result was not available" },
        { status: 500 },
      );
    }
    return NextResponse.json(body);
  }

  startBatch(batchInput);
  return NextResponse.json({ jobId });
}
