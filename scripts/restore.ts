/**
 * Restore a full backup JSON (created by GET /api/backup) into the database.
 * WARNING: This replaces all current data.
 *
 * Usage: npm run db:restore -- path/to/kips-backup-YYYY-MM-DD.json
 */
import { readFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";

const DATE_FIELDS = new Set(["createdAt", "updatedAt", "markedAt"]);

function reviveDates<T>(rows: T[]): T[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
    for (const key of Object.keys(out)) {
      if (DATE_FIELDS.has(key) && typeof out[key] === "string") {
        out[key] = new Date(out[key] as string);
      }
    }
    return out as T;
  });
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Usage: npm run db:restore -- <backup.json>");
    process.exit(1);
  }

  const backup = JSON.parse(readFileSync(filePath, "utf8"));
  if (backup?.app !== "kips-attendance" || backup?.version !== 1 || !backup?.data) {
    console.error("Not a valid kips-attendance backup file.");
    process.exit(1);
  }

  const data = backup.data;

  await prisma.$transaction(async (tx) => {
    // Delete in dependency order
    await tx.attendance.deleteMany();
    await tx.recognitionAttempt.deleteMany();
    await tx.securityLog.deleteMany();
    await tx.person.deleteMany();
    await tx.class.deleteMany();
    await tx.course.deleteMany();
    await tx.department.deleteMany();
    await tx.settings.deleteMany();
    await tx.admin.deleteMany();

    // Insert in dependency order
    if (data.admins?.length)
      await tx.admin.createMany({ data: reviveDates<Prisma.AdminCreateManyInput>(data.admins) });
    if (data.settings?.length)
      await tx.settings.createMany({ data: reviveDates<Prisma.SettingsCreateManyInput>(data.settings) });
    if (data.departments?.length)
      await tx.department.createMany({
        data: reviveDates<Prisma.DepartmentCreateManyInput>(data.departments),
      });
    if (data.courses?.length)
      await tx.course.createMany({ data: reviveDates<Prisma.CourseCreateManyInput>(data.courses) });
    if (data.classes?.length)
      await tx.class.createMany({ data: reviveDates<Prisma.ClassCreateManyInput>(data.classes) });
    if (data.people?.length)
      await tx.person.createMany({ data: reviveDates<Prisma.PersonCreateManyInput>(data.people) });
    if (data.attendance?.length)
      await tx.attendance.createMany({
        data: reviveDates<Prisma.AttendanceCreateManyInput>(data.attendance),
      });
    if (data.securityLogs?.length)
      await tx.securityLog.createMany({
        data: reviveDates<Prisma.SecurityLogCreateManyInput>(data.securityLogs),
      });
    if (data.recognitionAttempts?.length)
      await tx.recognitionAttempt.createMany({
        data: reviveDates<Prisma.RecognitionAttemptCreateManyInput>(data.recognitionAttempts),
      });
  });

  console.log("Restore complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
