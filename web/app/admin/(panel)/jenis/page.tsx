import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Kelola } from "@/components/admin/kelola"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Jenis gorden" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran === "survei") redirect("/admin/survei")
  return <Kelola modul="jenis" peran={admin.peran} />
}
