import { NextResponse } from "next/server";
import { getAnalysisRunCsv } from "@/lib/analysis-runs";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const trimmed = id?.trim();
  if (!trimmed) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const result = await getAnalysisRunCsv(trimmed);
  if (result.error || !result.csv) {
    return NextResponse.json(
      { error: result.error ?? "CSV not available" },
      { status: 404 },
    );
  }

  const filename = result.filename ?? "CTA.csv";
  return new NextResponse(result.csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/"/g, "")}"`,
    },
  });
}
