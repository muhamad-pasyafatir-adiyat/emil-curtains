"use client"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { api, GalatApi } from "@/lib/klien"

/** Mengambil data dashboard; `segarkan` memuat ulang tanpa mengosongkan layar. */
export function useData<T>(jalur: string | null) {
  const [hasil, setHasil] = useState<{ jalur: string; data: T } | null>(null)
  const [galat, setGalat] = useState("")
  const [giliran, setGiliran] = useState(0)
  useEffect(() => {
    if (!jalur) return
    let hidup = true
    api<T>(jalur).then((data) => { if (hidup) { setHasil({ jalur, data }); setGalat("") } })
      .catch((e: GalatApi) => { if (e.status === 401) location.assign("/admin/masuk"); else if (hidup) setGalat(e.message) })
    return () => { hidup = false }
  }, [jalur, giliran])
  const segarkan = useCallback(() => setGiliran((n) => n + 1), [])
  return { data: hasil?.data ?? null, memuat: !!jalur && hasil?.jalur !== jalur && !galat, galat, segarkan }
}

/** Menjalankan perubahan lalu memberi tahu hasilnya. Mengembalikan true bila berhasil. */
export async function simpan(kerja: () => Promise<unknown>, pesan: string) {
  try { await kerja(); toast.success(pesan); return true } catch (e) {
    if ((e as GalatApi).status === 401) location.assign("/admin/masuk")
    toast.error((e as Error).message)
    return false
  }
}
