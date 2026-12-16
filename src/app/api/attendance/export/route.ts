import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { sanitizeCsvCell, sanitizeSheetText } from "@/lib/sanitize";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const department = searchParams.get("department");
  const className = searchParams.get("class");
  const q = searchParams.get("q");
  const formatType = searchParams.get("format") || "csv";

  const tokens = q ? q.trim().split(/\s+/).filter(Boolean) : [];

  const logs = await prisma.attendance.findMany({
    where: {
      ...(from || to
        ? {
            markedAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {}),
            },
          }
        : {}),
      person: {
        ...(department
          ? { department: { contains: department, mode: "insensitive" as const } }
          : {}),
        ...(className
          ? { className: { contains: className, mode: "insensitive" as const } }
          : {}),
        ...(tokens.length > 0
          ? {
              AND: tokens.map((token) => ({
                OR: [
                  { name: { contains: token, mode: "insensitive" as const } },
                  { rollNumber: { contains: token, mode: "insensitive" as const } },
                  { department: { contains: token, mode: "insensitive" as const } },
                  { className: { contains: token, mode: "insensitive" as const } },
                ],
              })),
            }
          : {}),
      },
    },
    include: {
      person: true,
    },
    orderBy: { markedAt: "desc" },
  });

  const rows = logs.map((l) => ({
    Name: sanitizeSheetText(l.person.name),
    "Roll Number": sanitizeSheetText(l.person.rollNumber),
    Department: sanitizeSheetText(l.person.department),
    Class: sanitizeSheetText(l.person.className),
    Date: format(l.markedAt, "yyyy-MM-dd"),
    Time: format(l.markedAt, "HH:mm:ss"),
    Method: l.method,
    Confidence: l.confidence != null ? `${Math.round(l.confidence * 100)}%` : "",
    Note: sanitizeSheetText(l.note),
  }));

  if (formatType === "xlsx") {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new NextResponse(buf, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="kips-attendance.xlsx"`,
      },
    });
  }

  const header = Object.keys(
    rows[0] || {
      Name: "",
      "Roll Number": "",
      Department: "",
      Class: "",
      Date: "",
      Time: "",
      Method: "",
      Confidence: "",
      Note: "",
    }
  );
  const csv = [
    header.map((h) => sanitizeCsvCell(h)).join(","),
    ...rows.map((r) =>
      header.map((h) => sanitizeCsvCell((r as Record<string, string>)[h] ?? "")).join(",")
    ),
  ].join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kips-attendance.csv"`,
    },
  });
}
