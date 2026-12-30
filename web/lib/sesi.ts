import "server-only"
import { cookies } from "next/headers"
import { API } from "./api-server"
import { SITUS } from "./situs"

export const KUKI = "sesi_admin"
export const opsiKuki = { httpOnly: true, sameSite: "strict" as const, secure: SITUS.startsWith("https"), path: "/" }

export type Peran = "pemilik" | "admin" | "survei"
export type Admin = { id: number; nama: string; email: string; peran: Peran }

export async function adminMasuk(): Promise<Admin | null> {
  const token = (await cookies()).get(KUKI)?.value
  if (!token) return null
  const r = await fetch(`${API}/api/v1/auth/me`, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" })
  if (r.status === 401 || r.status === 403) return null
  if (!r.ok) throw new Error(`API sesi: ${r.status}`)
  return r.json()
}
