import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Beranda } from "@/components/admin/beranda"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Beranda" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran === "survei") redirect("/admin/survei")
  return <Beranda />
}
