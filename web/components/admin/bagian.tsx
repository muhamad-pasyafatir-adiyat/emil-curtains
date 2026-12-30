import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { teks } from "@/lib/teks"
import type { StatusPesanan } from "@/lib/tipe"

export function Judul({ children, aksi, ket }: { children: React.ReactNode; aksi?: React.ReactNode; ket?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">{children}</h1>{ket && <p className="mt-1.5 max-w-2xl text-muted-foreground">{ket}</p>}</div>{aksi}
    </div>
  )
}

export function Muat({ galat, segarkan }: { galat: string; segarkan: () => void }) {
  if (galat) return <p role="alert" className="rounded-xl border p-5">{galat} <button className="font-semibold underline underline-offset-4" onClick={segarkan}>Muat ulang</button></p>
  return <div className="space-y-3" role="status" aria-label="Memuat"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
}

export function StatusBadge({ s }: { s: StatusPesanan }) {
  const isi = teks.id.status[s]
  if (s === "baru") return <Badge className="bg-merah text-white">{isi}</Badge>
  return <Badge variant={s === "selesai" ? "secondary" : s === "batal" ? "outline" : "default"} className={s === "batal" ? "text-muted-foreground line-through" : undefined}>{isi}</Badge>
}
