import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getMatchCandidates } from "@/lib/embedding-cache";
import { checkRateLimit, findBestMatch } from "@/lib/face-match";
import { requireKioskOrAdmin } from "@/lib/auth";
import {
  DEFAULT_CAMPUS_TIMEZONE,
  getCampusDayBounds,
  isPastCutoff,
} from "@/lib/timezone";

const schema = z.object({
  descriptor: z.array(z.number().finite()).length(128),
  livenessPassed: z.boolean(),
  confirm: z.boolean().optional().default(true),
  expectedPersonId: z.string().min(1).optional(),
});

export async function POST(req: Request) {
  const session = await requireKioskOrAdmin();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized: Admin or kiosk session required" },
      { status: 401 }
    );
  }

  const started = Date.now();

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  if (!checkRateLimit(`recognize:${ip}`, 80, 60_000)) {
    await prisma.recognitionAttempt.create({
      data: { success: false, reason: "rate_limited", ipHint: ip },
    });
    return NextResponse.json(
      { error: "Too many attempts. Wait a moment and try again." },
      { status: 429 }
    );
  }

  try {
    const body = schema.parse(await req.json());
    const settings = await prisma.settings.findUnique({ where: { id: "default" } });
    const threshold = settings?.matchThreshold ?? 0.55;
    const requireLiveness = settings?.requireLiveness ?? true;
    const timezone = settings?.timezone || DEFAULT_CAMPUS_TIMEZONE;
    const enableLateCutoff = settings?.enableLateCutoff ?? true;
    const lateCutoffTime = settings?.lateCutoffTime || "08:30";

    if (requireLiveness && !body.livenessPassed) {
      await prisma.recognitionAttempt.create({
        data: { success: false, reason: "liveness_failed", ipHint: ip },
      });
      return NextResponse.json(
        {
          matched: false,
          reason: "liveness_failed",
          message: "Liveness check failed. Blink once. Photos will not work.",
        },
        { status: 403 }
      );
    }

    const candidates = await getMatchCandidates();
    if (candidates.length === 0) {
      return NextResponse.json({
        matched: false,
        reason: "no_enrolled",
        message: "No faces enrolled yet. Ask an admin to enroll you first.",
      });
    }

    const match = findBestMatch(body.descriptor, candidates, threshold);

    if (!match) {
      await prisma.recognitionAttempt.create({
        data: { success: false, reason: "no_match", ipHint: ip },
      });
      return NextResponse.json({
        matched: false,
        reason: "no_match",
        message: "Face not recognized. Try again or ask your teacher.",
        ms: Date.now() - started,
      });
    }

    if (body.expectedPersonId && match.person.personId !== body.expectedPersonId) {
      return NextResponse.json(
        {
          matched: false,
          reason: "mismatch",
          message: "Profile mismatch. Please scan your face again.",
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const dayBounds = getCampusDayBounds(now, timezone);
    const already = await prisma.attendance.findFirst({
      where: {
        personId: match.person.personId,
        markedAt: { gte: dayBounds.start, lte: dayBounds.end },
      },
    });

    if (already) {
      await prisma.recognitionAttempt.create({
        data: {
          success: true,
          reason: "already_marked",
          distance: match.distance,
          ipHint: ip,
        },
      });
      return NextResponse.json({
        matched: true,
        alreadyMarked: true,
        pendingConfirmation: false,
        status: already.status,
        attendance: already,
        person: match.person,
        confidence: match.confidence,
        message: `Already marked today: ${match.person.name}`,
        ms: Date.now() - started,
      });
    }

    const nextStatus =
      enableLateCutoff && isPastCutoff(now, lateCutoffTime, timezone) ? "late" : "present";

    if (!body.confirm) {
      return NextResponse.json({
        matched: true,
        alreadyMarked: false,
        pendingConfirmation: true,
        status: nextStatus,
        person: match.person,
        confidence: match.confidence,
        message: "Confirm your identity to record attendance.",
        ms: Date.now() - started,
      });
    }

    const attendance = await prisma.attendance.create({
      data: {
        personId: match.person.personId,
        status: nextStatus,
        confidence: match.confidence,
        livenessPassed: body.livenessPassed,
        method: "face",
      },
    });

    await prisma.recognitionAttempt.create({
      data: {
        success: true,
        reason: nextStatus === "late" ? "marked_late" : "marked",
        distance: match.distance,
        ipHint: ip,
      },
    });

    return NextResponse.json({
      matched: true,
      alreadyMarked: false,
      pendingConfirmation: false,
      status: nextStatus,
      attendance,
      person: match.person,
      confidence: match.confidence,
      message:
        nextStatus === "late"
          ? `Marked late: ${match.person.name}`
          : `Marked present: ${match.person.name}`,
      ms: Date.now() - started,
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid recognition payload" }, { status: 400 });
    }
    console.error(e);
    return NextResponse.json({ error: "Recognition failed" }, { status: 500 });
  }
}
