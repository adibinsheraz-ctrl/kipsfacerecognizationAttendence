import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, requireAdmin, requireKioskOrAdmin } from "@/lib/auth";
import { DEFAULT_CAMPUS_TIMEZONE, isValidTimeZone } from "@/lib/timezone";

function sanitizeSettings(s: {
  id: string;
  collegeName: string;
  matchThreshold: number;
  cameraFacing: string;
  requireLiveness: boolean;
  darkModeDefault: boolean;
  enableLateCutoff: boolean;
  lateCutoffTime: string;
  timezone: string;
  kioskPinHash: string | null;
} | null) {
  if (!s) {
    return {
      id: "default",
      collegeName: "Kips College G-9",
      matchThreshold: 0.55,
      cameraFacing: "user",
      requireLiveness: true,
      darkModeDefault: false,
      enableLateCutoff: true,
      lateCutoffTime: "08:30",
      timezone: DEFAULT_CAMPUS_TIMEZONE,
      hasKioskPin: false,
    };
  }
  return {
    id: s.id,
    collegeName: s.collegeName,
    matchThreshold: s.matchThreshold,
    cameraFacing: s.cameraFacing,
    requireLiveness: s.requireLiveness,
    darkModeDefault: s.darkModeDefault,
    enableLateCutoff: s.enableLateCutoff,
    lateCutoffTime: s.lateCutoffTime,
    timezone: s.timezone,
    hasKioskPin: Boolean(s.kioskPinHash),
  };
}

export async function GET() {
  const session = await requireKioskOrAdmin();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const settings = await prisma.settings.findUnique({ where: { id: "default" } });
  return NextResponse.json({ settings: sanitizeSettings(settings) });
}

const schema = z.object({
  collegeName: z.string().min(2).max(120).optional(),
  matchThreshold: z.number().min(0.3).max(0.8).optional(),
  cameraFacing: z.enum(["user", "environment"]).optional(),
  requireLiveness: z.boolean().optional(),
  darkModeDefault: z.boolean().optional(),
  enableLateCutoff: z.boolean().optional(),
  lateCutoffTime: z
    .string()
    .regex(/^([01]?\d|2[0-3]):([0-5]\d)$/, "Cutoff time must be HH:mm")
    .optional(),
  timezone: z
    .string()
    .refine(isValidTimeZone, { message: "Invalid timezone" })
    .optional(),
  kioskPin: z
    .string()
    .regex(/^\d{4,8}$/, "Kiosk PIN must be 4 to 8 digits")
    .optional(),
  clearKioskPin: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = schema.parse(await req.json());
    const { kioskPin, clearKioskPin, ...fields } = body;

    let kioskPinUpdate: { kioskPinHash?: string | null } = {};
    if (clearKioskPin) {
      kioskPinUpdate = { kioskPinHash: null };
    } else if (kioskPin) {
      kioskPinUpdate = { kioskPinHash: await hashPassword(kioskPin) };
    }

    const settings = await prisma.settings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        collegeName: fields.collegeName || "Kips College G-9",
        matchThreshold: fields.matchThreshold ?? 0.55,
        cameraFacing: fields.cameraFacing || "user",
        requireLiveness: fields.requireLiveness ?? true,
        darkModeDefault: fields.darkModeDefault ?? false,
        enableLateCutoff: fields.enableLateCutoff ?? true,
        lateCutoffTime: fields.lateCutoffTime || "08:30",
        timezone: fields.timezone || DEFAULT_CAMPUS_TIMEZONE,
        ...(kioskPinUpdate.kioskPinHash !== undefined
          ? { kioskPinHash: kioskPinUpdate.kioskPinHash }
          : {}),
      },
      update: {
        ...fields,
        ...kioskPinUpdate,
      },
    });
    return NextResponse.json({ settings: sanitizeSettings(settings) });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json(
        { error: e.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
