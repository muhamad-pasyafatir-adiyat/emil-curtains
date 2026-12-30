import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Kombinasi } from "@/components/admin/kombinasi"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Kombinasi" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran === "survei") redirect("/admin/survei")
  return <Kombinasi />
}
