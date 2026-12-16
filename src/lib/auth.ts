/**
 * © 2024–2025 Adi Bin Sheraz — adi.binsheraz@gmail.com
 * Kips College G-9 Face Recognition Attendance System.
 * Confidential & Proprietary. All Rights Reserved.
 */

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "./db";

export const SESSION_COOKIE_NAME = "kips_admin_session";
const MAX_AGE = 60 * 60 * 8; // 8 hours

export type SessionScope = "admin" | "kiosk";

export type SessionPayload = {
  id: string;
  email: string;
  name: string;
  role: "admin";
  scope: SessionScope;
};

const DEV_JWT_FALLBACK = "kips-dev-jwt-secret-change-me";
let warnedJwtFallback = false;

export function secret() {
  const configured = process.env.JWT_SECRET;
  if (
    process.env.NODE_ENV === "production" &&
    (!configured || configured === DEV_JWT_FALLBACK || configured.includes("change-in-prod")) &&
    !warnedJwtFallback
  ) {
    warnedJwtFallback = true;
    console.error(
      "[SECURITY WARNING] JWT_SECRET is missing or using a development default in production!"
    );
  }
  return new TextEncoder().encode(configured || DEV_JWT_FALLBACK);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.role !== "admin" || !payload.sub) return null;
    const scope: SessionScope = payload.scope === "kiosk" ? "kiosk" : "admin";
    return {
      id: payload.sub as string,
      email: payload.email as string,
      name: payload.name as string,
      role: "admin",
      scope,
    };
  } catch {
    return null;
  }
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(
  admin: { id: string; email: string; name: string },
  scope: SessionScope = "admin"
) {
  const token = await new SignJWT({
    sub: admin.id,
    email: admin.email,
    name: admin.name,
    role: "admin",
    scope,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());

  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });

  return token;
}

export async function destroySession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Requires a full Admin session (rejects Kiosk-locked sessions). */
export async function requireAdmin() {
  const session = await getSession();
  if (!session || session.scope !== "admin") return null;
  const admin = await prisma.admin.findUnique({ where: { id: session.id } });
  if (!admin) return null;
  return session;
}

/** Allows either an active Admin session or a Kiosk-locked session. */
export async function requireKioskOrAdmin() {
  const session = await getSession();
  if (!session) return null;
  const admin = await prisma.admin.findUnique({ where: { id: session.id } });
  if (!admin) return null;
  return session;
}
