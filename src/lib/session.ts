import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * Sessions de caisse.
 *  - Appareil : le gérant « ouvre la caisse » sur une tablette ; elle reçoit un cookie
 *    signé valable 1 an, révocable depuis le tableau de bord (table devices).
 *  - Employé : sur un appareil enregistré, l'employé tape son code à 4 chiffres et reçoit
 *    un cookie signé valable 12 heures.
 */
const DEVICE_COOKIE = "rt_device";
const STAFF_COOKIE = "rt_staff";
const key = () => new TextEncoder().encode(env.sessionSecret);

const cookieBase = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

export interface DeviceSession { shopId: string; deviceId: string }
export interface StaffSession extends DeviceSession { staffId: string; staffName: string }

async function signToken(payload: Record<string, string>, ttl: string, aud: string) {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(ttl).setAudience(aud).sign(key());
}

async function read<T>(name: string, aud: string): Promise<T | null> {
  const raw = (await cookies()).get(name)?.value;
  if (!raw) return null;
  try {
    const { payload } = await jwtVerify(raw, key(), { audience: aud, algorithms: ["HS256"] });
    return payload as T;
  } catch {
    return null;
  }
}

export async function setDeviceSession(s: DeviceSession) {
  (await cookies()).set(DEVICE_COOKIE, await signToken({ ...s }, "365d", "device"), { ...cookieBase, maxAge: 365 * 86400 });
}
export const getDeviceSession = () => read<DeviceSession>(DEVICE_COOKIE, "device");

export async function setStaffSession(s: StaffSession) {
  (await cookies()).set(STAFF_COOKIE, await signToken({ ...s }, "12h", "staff"), { ...cookieBase, maxAge: 12 * 3600 });
}
export const getStaffSession = () => read<StaffSession>(STAFF_COOKIE, "staff");

export async function clearStaffSession() {
  (await cookies()).delete(STAFF_COOKIE);
}
export async function clearDeviceSession() {
  const c = await cookies();
  c.delete(STAFF_COOKIE);
  c.delete(DEVICE_COOKIE);
}
