import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AturanHarga } from "@/components/admin/harga"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Aturan harga" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  if (admin.peran !== "pemilik") redirect("/admin")
  return <AturanHarga />
}
