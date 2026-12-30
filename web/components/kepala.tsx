"use client"
import { MenuIcon, MoonIcon, ShoppingBagIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useKeranjang } from "@/lib/keranjang"
import { jalur } from "@/lib/situs"
import { teks } from "@/lib/teks"
import type { Bahasa } from "@/lib/tipe"
import { cn } from "@/lib/utils"
import { Merek } from "./merek"

export function TombolTema({ label }: { label: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button variant="ghost" size="icon-xl" aria-label={label} onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <SunIcon className="size-5 dark:hidden" /><MoonIcon className="hidden size-5 dark:block" />
    </Button>
  )
}

export function Kepala({ lang }: { lang: Bahasa }) {
  const t = teks[lang].nav
  const path = usePathname()
  const polos = path.replace(/^\/(en|id)(?=\/|$)/, "") || "/"
  const jumlah = useKeranjang().length
  const [menu, setMenu] = useState(false)
  const tautan = [["/katalog", t.katalog], ["/rancang", t.rancang], ["/survei", t.survei], ["/panduan-ukur", t.panduan]] as const
  const lain: Bahasa = lang === "id" ? "en" : "id"

  const daftar = (kelas: string) => tautan.map(([href, label]) => (
    <Link key={href} href={jalur(lang, href)} onClick={() => setMenu(false)} aria-current={polos.startsWith(href) ? "page" : undefined}
      className={cn("rounded-md decoration-merah decoration-[3px] underline-offset-8 hover:underline aria-[current=page]:underline", kelas)}>{label}</Link>
  ))

  return (
    <header className="wadah flex h-16 items-center justify-between gap-4">
      <a href="#isi" className="sr-only z-50 rounded-lg bg-foreground px-4 py-2 text-background focus:not-sr-only focus:absolute focus:top-2 focus:left-2">{t.lewati}</a>
      <Link href={jalur(lang)} aria-label="Emil Gorden"><Merek /></Link>
      <nav className="hidden gap-7 text-[0.95rem] font-medium lg:flex">{daftar("")}</nav>
      <div className="flex items-center">
        <a href={jalur(lain, polos)} hrefLang={lain} lang={lain} aria-label={lain === "en" ? "EN, English" : "ID, Bahasa Indonesia"}
          className="grid h-11 min-w-11 place-items-center rounded-xl text-sm font-semibold hover:bg-muted">{lain.toUpperCase()}</a>
        <TombolTema label={t.gelap} />
        <Button asChild variant="ghost" size="icon-xl" className="relative">
          <Link href={jalur(lang, "/pesan")} aria-label={`${t.keranjang} (${jumlah})`}>
            <ShoppingBagIcon className="size-5" />
            {jumlah > 0 && <span className="angka absolute top-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-merah text-xs font-bold text-white">{jumlah}</span>}
          </Link>
        </Button>
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetTrigger asChild><Button variant="ghost" size="icon-xl" className="lg:hidden" aria-label={t.menu}><MenuIcon className="size-5" /></Button></SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <SheetHeader><SheetTitle>{t.menu}</SheetTitle></SheetHeader>
            <nav className="grid gap-1 px-4">{daftar("py-3 text-xl font-semibold")}</nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
