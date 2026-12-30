import { revalidateTag } from "next/cache"
import { NextResponse, type NextRequest } from "next/server"
import { API, TAG_KATALOG } from "@/lib/api-server"
import { KUKI, opsiKuki } from "@/lib/sesi"

const MENGUBAH_KATALOG = /^admin\/(types|patterns|colors|variants|pricing|areas)(\/|$)/
const tolak = (status: number, galat: string, pesan: string) => NextResponse.json({ galat, pesan }, { status })

/** Proksi ke API Axum: menempelkan token dari kuki httpOnly dan menyegarkan cache katalog. */
async function teruskan(req: NextRequest, { params }: { params: Promise<{ jalur: string[] }> }) {
  const jalur = (await params).jalur.map(encodeURIComponent).join("/")
  const ubah = req.method !== "GET"
  if (ubah) {
    const asal = req.headers.get("origin")
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host")
    if (asal && new URL(asal).host !== host) return tolak(403, "asal_ditolak", "Permintaan datang dari situs lain.")
    if (Number(req.headers.get("content-length") ?? 0) > 512 * 1024) return tolak(413, "terlalu_besar", "Data terlalu besar.")
  }

  const h = new Headers({ accept: "application/json" })
  const tipe = req.headers.get("content-type")
  if (tipe) h.set("content-type", tipe)
  const ip = req.headers.get("x-forwarded-for")?.split(",").pop()?.trim()
  if (ip) h.set("x-forwarded-for", ip)
  const token = req.cookies.get(KUKI)?.value
  if (token) h.set("authorization", `Bearer ${token}`)

  let r: Response
  try {
    r = await fetch(`${API}/api/v1/${jalur}${req.nextUrl.search}`, {
      method: req.method, headers: h, body: ubah ? await req.arrayBuffer() : undefined, cache: "no-store", signal: AbortSignal.timeout(20_000),
    })
  } catch {
    return tolak(502, "kesalahan_server", "Server belum menjawab. Coba lagi sebentar.")
  }
  if (ubah && r.ok && MENGUBAH_KATALOG.test(jalur)) revalidateTag(TAG_KATALOG)

  if (jalur === "auth/login" && r.ok) {
    const { token, berlaku_detik, ...profil } = await r.json()
    const balas = NextResponse.json(profil)
    balas.cookies.set(KUKI, token, { ...opsiKuki, maxAge: berlaku_detik })
    return balas
  }
  const kepala = new Headers()
  for (const k of ["content-type", "cache-control"]) { const v = r.headers.get(k); if (v) kepala.set(k, v) }
  if (!kepala.has("cache-control")) kepala.set("cache-control", "no-store")
  return new NextResponse(r.status === 204 ? null : r.body, { status: r.status, headers: kepala })
}

export { teruskan as GET, teruskan as POST, teruskan as PATCH, teruskan as PUT, teruskan as DELETE }
