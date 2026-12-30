"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, GalatApi } from "@/lib/klien"

export function FormMasuk() {
  const [galat, setGalat] = useState(""), [sibuk, setSibuk] = useState(false)
  return (
    <form className="space-y-5" onSubmit={async (e) => {
      e.preventDefault()
      const d = new FormData(e.currentTarget)
      setSibuk(true); setGalat("")
      try {
        const { peran } = await api<{ peran: string }>("/auth/login", "POST", { email: d.get("email"), kata_sandi: d.get("sandi") })
        location.assign(peran === "survei" ? "/admin/survei" : "/admin")
      } catch (e) {
        const g = e as GalatApi
        setGalat(g.kode === "terlalu_sering" ? "Terlalu banyak percobaan. Tunggu 15 menit lalu coba lagi." : g.message); setSibuk(false)
      }
    }}>
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="username" required className="h-11" /></div>
      <div className="space-y-2"><Label htmlFor="sandi">Kata sandi</Label><Input id="sandi" name="sandi" type="password" autoComplete="current-password" required className="h-11" /></div>
      {galat && <p role="alert" className="text-sm text-merah-teks">{galat}</p>}
      <Button size="xl" className="w-full" disabled={sibuk}>{sibuk ? "Memeriksa" : "Masuk"}</Button>
    </form>
  )
}
