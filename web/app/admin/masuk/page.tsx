import type { Metadata } from "next"
import { FormMasuk } from "@/components/admin/form-masuk"
import { Merek } from "@/components/merek"

export const metadata: Metadata = { title: "Masuk" }

export default function Masuk() {
  return (
    <main className="grid min-h-svh place-items-center bg-dinding p-4">
      <div className="w-full max-w-sm border-t-[7px] border-rel bg-background p-8"><Merek /><h1 className="mt-8 mb-6 text-2xl font-bold tracking-tight">Masuk ke dashboard</h1><FormMasuk /></div>
    </main>
  )
}
