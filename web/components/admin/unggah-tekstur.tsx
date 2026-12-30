"use client"
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/klien"

const MAKS = 400 * 1024

/** Memperkecil ke 1024 px dan menurunkan mutu sampai muat 400 KB. */
async function keWebp(f: File): Promise<Blob> {
  const g = await createImageBitmap(f)
  let sisi = 1024
  for (let i = 0; i < 12; i++) {
    const s = Math.min(1, sisi / Math.max(g.width, g.height))
    const k = document.createElement("canvas")
    k.width = Math.round(g.width * s); k.height = Math.round(g.height * s)
    k.getContext("2d")!.drawImage(g, 0, 0, k.width, k.height)
    const b = await new Promise<Blob | null>((r) => k.toBlob(r, "image/webp", 0.88 - (i % 4) * 0.13))
    if (b?.type !== "image/webp") throw new Error("Peramban ini tidak bisa membuat WebP. Pakai Chrome, Edge, atau Firefox.")
    if (b.size <= MAKS) return b
    if (i % 4 === 3) sisi *= 0.75
  }
  throw new Error("Gambar tidak bisa dikecilkan sampai 400 KB.")
}

export function UnggahTekstur({ label, bantu, awal, ubah }: { label: string; bantu?: string; awal: string | null; ubah: (kunci: string | null) => void }) {
  const id = useId()
  const [url, setUrl] = useState(awal), [ket, setKet] = useState("")
  async function pilih(f?: File) {
    if (!f) return
    setKet("Mengunggah")
    try {
      const b = await keWebp(f)
      const t = await api<{ kunci: string; url_unggah: string }>("/admin/uploads", "POST", { tipe: "image/webp", ukuran: b.size })
      const r = await fetch(t.url_unggah, { method: "PUT", headers: { "content-type": "image/webp" }, body: b })
      if (!r.ok) throw new Error(`Penyimpanan menolak berkas (${r.status}). Coba lagi.`)
      setUrl(URL.createObjectURL(b)); ubah(t.kunci); setKet(`Terunggah, ${Math.round(b.size / 1024)} KB`)
    } catch (e) {
      setKet(e instanceof DOMException ? "Berkas itu bukan gambar yang bisa dibaca." : e instanceof TypeError ? "Penyimpanan tidak bisa dihubungi. Coba lagi." : (e as Error).message)
    }
  }
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-3">
        {/* empat ubin supaya sambungan di tepi terlihat */}
        <div className="size-20 shrink-0 rounded-lg border bg-muted" style={url ? { backgroundImage: `url("${url}")`, backgroundSize: "50%" } : undefined} />
        <div className="min-w-0 space-y-1.5">
          <input id={id} type="file" accept="image/*" onChange={(e) => pilih(e.target.files?.[0])} className="w-full text-sm file:mr-2 file:h-9 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-border file:bg-background file:px-3 file:font-medium" />
          {url && <Button type="button" variant="link" className="h-auto p-0" onClick={() => { setUrl(null); ubah(null); setKet("Memakai bawaan") }}>Lepas gambar</Button>}
        </div>
      </div>
      <p role="status" className="text-sm font-medium empty:hidden">{ket}</p>
      {bantu && <p className="text-sm text-muted-foreground">{bantu}</p>}
    </div>
  )
}
