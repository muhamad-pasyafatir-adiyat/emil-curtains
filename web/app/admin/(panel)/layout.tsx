import { redirect } from "next/navigation"
import { Navigasi } from "@/components/admin/navigasi"
import { adminMasuk } from "@/lib/sesi"

export const dynamic = "force-dynamic"

export default async function TataPanel({ children }: { children: React.ReactNode }) {
  const admin = await adminMasuk()
  if (!admin) redirect("/admin/masuk")
  return <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]"><Navigasi admin={admin} /><main className="min-w-0 p-4 sm:p-8">{children}</main></div>
}
