import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  buildAttendanceReport,
  parseReportScope,
  parseReportTimeframe,
} from "@/lib/attendance-report";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const scope = parseReportScope(searchParams.get("scope"));
  if (!scope) {
    return NextResponse.json(
      { error: "Scope must be college, department, or class." },
      { status: 400 }
    );
  }
  const timeframe = parseReportTimeframe(searchParams.get("timeframe"));

  const result = await buildAttendanceReport({
    scope,
    departmentId: searchParams.get("departmentId"),
    classId: searchParams.get("classId"),
    timeframe,
    generatedBy: admin.name || admin.email || "Administrator",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  // The screen does not need the full log list. The export route includes it.
  const view = { ...result.report, logs: [] };
  return NextResponse.json({ report: view });
}
