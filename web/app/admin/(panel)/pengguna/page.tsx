import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Pengguna } from "@/components/admin/pengguna"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Pengguna" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran !== "pemilik") redirect("/admin")
  return <Pengguna saya={admin.id} />
}
