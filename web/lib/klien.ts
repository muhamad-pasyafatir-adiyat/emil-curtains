import { sha256 } from "@noble/hashes/sha2.js"
import { utf8ToBytes } from "@noble/hashes/utils.js"

export class GalatApi extends Error {
  constructor(public kode: string, pesan: string, public status: number, public data?: { total?: number }) { super(pesan) }
}

export async function api<T = unknown>(jalur: string, metode = "GET", isi?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api/v1${jalur}`, {
      method: metode, cache: "no-store",
      headers: isi === undefined ? {} : { "content-type": "application/json" },
      body: isi === undefined ? undefined : JSON.stringify(isi),
    })
  } catch {
    throw new GalatApi("jaringan", "Tidak ada sambungan ke server. Periksa internet lalu coba lagi.", 0)
  }
  if (r.status === 204) return undefined as T
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new GalatApi(j?.galat ?? "kesalahan_server", j?.pesan ?? "Server gagal memproses permintaan. Coba lagi.", r.status, j?.data)
  return j as T
}

/** Menyelesaikan teka-teki kecil dari server sebelum mengirim form (lihat keamanan.rs). */
export async function buktiRobot() {
  const { tantangan, bit_nol } = await api<{ tantangan: string; bit_nol: number }>("/anti-robot")
  for (let n = 0; ; n++) {
    const h = sha256(utf8ToBytes(`${tantangan}:${n}`))
    if (Math.clz32(((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0) >= bit_nol) return { tantangan, jawaban: String(n) }
    // beri giliran pada layar supaya tidak membeku
    if (n % 4000 === 3999) await new Promise((r) => setTimeout(r))
  }
}
