import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { sanitizeText } from "@/lib/sanitize";

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const department = searchParams.get("department");
  const className = searchParams.get("class");
  const personId = searchParams.get("personId");
  const status = searchParams.get("status");
  const q = searchParams.get("q");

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
      ...(personId ? { personId } : {}),
      ...(status ? { status } : {}),
      person: {
        ...(department
          ? { department: { contains: department, mode: "insensitive" as const } }
          : {}),
        ...(className
          ? { className: { contains: className, mode: "insensitive" as const } }
          : {}),
        ...(q && q.trim().split(/\s+/).filter(Boolean).length > 0
          ? {
              AND: q
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((token) => ({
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
      person: {
        select: {
          id: true,
          name: true,
          rollNumber: true,
          department: true,
          className: true,
          thumbnail: true,
        },
      },
    },
    orderBy: { markedAt: "desc" },
    take: 500,
  });

  return NextResponse.json({ logs });
}

const manualSchema = z.object({
  personId: z.string().min(1),
  status: z.enum(["present", "late", "absent"]).optional().default("present"),
  note: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = manualSchema.parse(await req.json());
    const attendance = await prisma.attendance.create({
      data: {
        personId: body.personId,
        status: body.status,
        method: "manual",
        livenessPassed: true,
        note: body.note ? sanitizeText(body.note) : "Manual entry by admin",
      },
      include: {
        person: {
          select: {
            id: true,
            name: true,
            rollNumber: true,
            department: true,
            className: true,
          },
        },
      },
    });
    return NextResponse.json({ attendance }, { status: 201 });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to mark attendance" }, { status: 500 });
  }
}
