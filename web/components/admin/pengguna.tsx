"use client"
import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/klien"
import type { Peran } from "@/lib/sesi"
import { Judul, Muat } from "./bagian"
import { simpan, useData } from "./data"

type Orang = { id: number; nama: string; email: string; peran: Peran; aktif: boolean }
const PERAN: [Peran, string, string][] = [["pemilik", "Pemilik", "Semua modul, termasuk harga dan pengguna."], ["admin", "Admin toko", "Katalog, pesanan, dan jadwal survei. Tidak bisa mengubah harga."], ["survei", "Tim survei", "Jadwal yang ditugaskan dan hasil ukur. Tidak melihat harga."]]

export function Pengguna({ saya }: { saya: number }) {
  const { data, galat, segarkan } = useData<Orang[]>("/admin/users")
  const [form, setForm] = useState<Orang | "baru" | null>(null)
  return (
    <>
      <Judul aksi={<Button size="xl" onClick={() => setForm("baru")}>Tambah pengguna</Button>}>Pengguna</Judul>
      {!data ? <Muat galat={galat} segarkan={segarkan} /> : <div className="overflow-hidden rounded-xl border"><Table><TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Email</TableHead><TableHead>Peran</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Aksi</span></TableHead></TableRow></TableHeader>
        <TableBody>{data.map((o) => <TableRow key={o.id}><TableCell className="font-semibold">{o.nama}{o.id === saya && " (Anda)"}</TableCell><TableCell>{o.email}</TableCell><TableCell>{PERAN.find((p) => p[0] === o.peran)?.[1]}</TableCell><TableCell>{o.aktif ? <Badge variant="secondary">Aktif</Badge> : <Badge variant="outline">Nonaktif</Badge>}</TableCell><TableCell className="text-right"><Button variant="ghost" className="h-10" aria-label={`Ubah ${o.nama}`} onClick={() => setForm(o)}>Ubah</Button></TableCell></TableRow>)}</TableBody></Table></div>}
      {form && <Form o={form === "baru" ? null : form} sendiri={form !== "baru" && form.id === saya} tutup={() => setForm(null)} usai={() => { setForm(null); segarkan() }} />}
    </>
  )
}

function Form({ o, sendiri, tutup, usai }: { o: Orang | null; sendiri: boolean; tutup: () => void; usai: () => void }) {
  const [d, setD] = useState({ nama: o?.nama ?? "", email: o?.email ?? "", peran: o?.peran ?? ("admin" as Peran), aktif: o?.aktif ?? true, kata_sandi: "" })
  return (
    <Dialog open onOpenChange={(b) => !b && tutup()}><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>{o ? `Ubah ${o.nama}` : "Tambah pengguna"}</DialogTitle></DialogHeader>
      <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); if (await simpan(() => api(o ? `/admin/users/${o.id}` : "/admin/users", o ? "PATCH" : "POST", d), `${d.nama} disimpan`)) usai() }}>
        <div className="space-y-2"><Label htmlFor="n">Nama</Label><Input id="n" required maxLength={80} value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} className="h-11" /></div>
        <div className="space-y-2"><Label htmlFor="e">Email</Label><Input id="e" type="email" required autoComplete="off" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} className="h-11" /></div>
        <div className="space-y-2"><Label htmlFor="p">Peran</Label><Select value={d.peran} disabled={sendiri} onValueChange={(v) => setD({ ...d, peran: v as Peran })}><SelectTrigger id="p" className="h-11! w-full"><SelectValue /></SelectTrigger><SelectContent>{PERAN.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select><p className="text-sm text-muted-foreground">{PERAN.find((p) => p[0] === d.peran)?.[2]}</p></div>
        <div className="space-y-2"><Label htmlFor="s">{o ? "Kata sandi baru (kosongkan bila tetap)" : "Kata sandi"}</Label><Input id="s" type="password" autoComplete="new-password" minLength={10} required={!o} value={d.kata_sandi} onChange={(e) => setD({ ...d, kata_sandi: e.target.value })} className="h-11" /><p className="text-sm text-muted-foreground">Minimal 10 karakter.</p></div>
        {o && !sendiri && <label className="flex min-h-11 items-center justify-between rounded-lg border px-3 text-sm font-medium">Akun aktif<Switch checked={d.aktif} onCheckedChange={(aktif) => setD({ ...d, aktif })} /></label>}
        <DialogFooter><Button type="button" variant="outline" className="h-11" onClick={tutup}>Batal</Button><Button className="h-11">Simpan</Button></DialogFooter></form></DialogContent></Dialog>
  )
}
