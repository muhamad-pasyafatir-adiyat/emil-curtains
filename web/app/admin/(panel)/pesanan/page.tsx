import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Pesanan } from "@/components/admin/pesanan"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Pesanan" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran === "survei") redirect("/admin/survei")
  return <Pesanan />
}
