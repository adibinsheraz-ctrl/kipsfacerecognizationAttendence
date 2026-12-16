import { NextResponse } from "next/server";
import { createSession, requireKioskOrAdmin } from "@/lib/auth";

export async function POST() {
  const session = await requireKioskOrAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await createSession(
    { id: session.id, email: session.email, name: session.name },
    "kiosk"
  );

  return NextResponse.json({ ok: true, scope: "kiosk" });
}
