import { NextResponse } from "next/server"
import { KUKI, opsiKuki } from "@/lib/sesi"

/** Keluar dari dashboard. */
export function DELETE() {
  const r = new NextResponse(null, { status: 204 })
  r.cookies.set(KUKI, "", { ...opsiKuki, maxAge: 0 })
  return r
}
