"use client"
import { useEffect, useState } from "react"
import { muatHarga } from "@/lib/wasm"

type Modul = Awaited<ReturnType<typeof muatHarga>>

/** Modul harga WASM; null selama dimuat. */
export function useHarga() {
  const [modul, setModul] = useState<Modul | null>(null)
  const [gagal, setGagal] = useState(false)
  useEffect(() => {
    let hidup = true
    muatHarga().then((m) => hidup && setModul(() => m), () => hidup && setGagal(true))
    return () => { hidup = false }
  }, [])
  return { modul, gagal }
}
