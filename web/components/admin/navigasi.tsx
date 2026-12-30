"use client"
import { MenuIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { TombolTema } from "@/components/kepala"
import { Merek } from "@/components/merek"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import type { Admin, Peran } from "@/lib/sesi"

const MODUL: [string, string, Peran[]][] = [
  ["/admin", "Beranda", ["pemilik", "admin"]], ["/admin/pesanan", "Pesanan", ["pemilik", "admin"]], ["/admin/survei", "Jadwal survei", ["pemilik", "admin", "survei"]],
  ["/admin/jenis", "Jenis gorden", ["pemilik", "admin"]], ["/admin/motif", "Motif", ["pemilik", "admin"]], ["/admin/warna", "Warna", ["pemilik", "admin"]],
  ["/admin/kombinasi", "Kombinasi", ["pemilik", "admin"]], ["/admin/harga", "Aturan harga", ["pemilik"]], ["/admin/area", "Area layanan", ["pemilik", "admin"]], ["/admin/pengguna", "Pengguna", ["pemilik"]],
]
const PERAN = { pemilik: "Pemilik", admin: "Admin toko", survei: "Tim survei" }

export function Navigasi({ admin }: { admin: Admin }) {
  const path = usePathname()
  const [buka, setBuka] = useState(false)
  const daftar = (
    <nav className="grid gap-0.5" aria-label="Modul">
      {MODUL.filter(([, , p]) => p.includes(admin.peran)).map(([h, l]) => (
        <Link key={h} href={h} onClick={() => setBuka(false)} aria-current={path === h ? "page" : undefined}
          className="flex min-h-10 items-center rounded-lg border-l-[3px] border-transparent px-3 hover:bg-muted aria-[current=page]:border-merah aria-[current=page]:bg-muted aria-[current=page]:font-semibold">{l}</Link>
      ))}
    </nav>
  )
  const akun = (
    <div className="flex items-center justify-between gap-2 border-t pt-4 text-sm">
      <span className="min-w-0"><span className="block truncate font-semibold">{admin.nama}</span><span className="text-muted-foreground">{PERAN[admin.peran]}</span></span>
      <span className="flex items-center"><TombolTema label="Ganti mode terang atau gelap" />
        <Button variant="ghost" className="h-11" onClick={async () => { await fetch("/api/sesi", { method: "DELETE" }); location.assign("/admin/masuk") }}>Keluar</Button></span>
    </div>
  )
  return (
    <>
      <aside className="sticky top-0 hidden h-svh flex-col gap-8 border-r p-5 lg:flex"><Merek />{daftar}<div className="mt-auto">{akun}</div></aside>
      <header className="flex h-16 items-center justify-between border-b px-4 lg:hidden"><Merek />
        <Sheet open={buka} onOpenChange={setBuka}>
          <SheetTrigger asChild><Button variant="ghost" size="icon-xl" aria-label="Menu"><MenuIcon className="size-5" /></Button></SheetTrigger>
          <SheetContent aria-describedby={undefined}><SheetHeader><SheetTitle>Menu</SheetTitle></SheetHeader><div className="grid gap-6 px-4">{daftar}{akun}</div></SheetContent>
        </Sheet>
      </header>
    </>
  )
}
