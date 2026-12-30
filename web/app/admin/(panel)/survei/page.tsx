import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { JadwalSurvei } from "@/components/admin/survei"
import { adminMasuk } from "@/lib/sesi"

export const metadata: Metadata = { title: "Jadwal survei" }

export default async function Halaman() {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  
  return <JadwalSurvei peran={admin.peran} />
}
