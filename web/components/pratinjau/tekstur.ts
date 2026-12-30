import * as THREE from "three"
import { ubinMotif } from "@/lib/motif"
import type { Motif } from "@/lib/tipe"

const UKURAN = 512

function siapkan(t: THREE.Texture, warna: boolean) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  t.colorSpace = warna ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.needsUpdate = true
  return t
}

/** Ubin corak bawaan digambar ke kanvas: putih = kain, gelap = tinta. */
async function corakBawaan(slug: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${UKURAN}" height="${UKURAN}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><g opacity=".34">${ubinMotif(slug, "#000")}</g></svg>`
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await img.decode()
  const k = document.createElement("canvas")
  k.width = k.height = UKURAN
  k.getContext("2d")!.drawImage(img, 0, 0, UKURAN, UKURAN)
  return siapkan(new THREE.CanvasTexture(k), true)
}

/** Peta normal anyaman serat, dihitung dari peta ketinggian yang menyambung di tepi. */
function anyaman(kasar: boolean) {
  const n = 256, benang = kasar ? 16 : 32
  const acak = Array.from({ length: benang }, (_, i) => 0.65 + 0.35 * Math.sin(i * 12.9898 + 4) * (kasar ? 1 : 0.4))
  const tinggi = (x: number, y: number) => {
    const u = ((x + n) % n) / n * benang, v = ((y + n) % n) / n * benang
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const atas = (i + j) % 2 === 0
    const a = Math.sin((u - i) * Math.PI) * acak[i], b = Math.sin((v - j) * Math.PI) * acak[j]
    return atas ? a * 0.7 + b * 0.3 : b * 0.7 + a * 0.3
  }
  const d = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (tinggi(x - 1, y) - tinggi(x + 1, y)) * 1.6, dy = (tinggi(x, y - 1) - tinggi(x, y + 1)) * 1.6
    const p = Math.hypot(dx, dy, 1), i = (y * n + x) * 4
    d.set([(dx / p) * 127 + 128, (dy / p) * 127 + 128, (1 / p) * 127 + 128, 255], i)
  }
  const t = new THREE.DataTexture(d, n, n)
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  return siapkan(t, false)
}

export type Corak = {
  warna: THREE.Texture; normal: THREE.Texture
  mode: Motif["mode_ulang"]; ulang_m: number
  /** Peta normal bawaan punya skala serat sendiri, terpisah dari ukuran corak. */
  ulangNormal_m: number | null; kuatNormal: number
}

export class GudangTekstur {
  private simpan = new Map<string, Promise<THREE.Texture>>()
  private pemuat = new THREE.TextureLoader().setCrossOrigin("anonymous")

  private ambil(kunci: string, buat: () => THREE.Texture | Promise<THREE.Texture>) {
    let j = this.simpan.get(kunci)
    if (!j) {
      j = Promise.resolve().then(buat)
      j.catch(() => this.simpan.delete(kunci))
      this.simpan.set(kunci, j)
    }
    return j
  }

  async corak(m: Motif): Promise<Corak> {
    const linen = m.slug === "linen"
    const bawaan = () => this.ambil(`c:${m.slug}`, () => corakBawaan(m.slug))
    const serat = () => this.ambil(`n:${linen}`, () => anyaman(linen))
    const [warna, normal] = await Promise.all([
      m.peta_corak
        ? this.ambil(m.peta_corak, async () => siapkan(await this.pemuat.loadAsync(m.peta_corak!), true)).catch(bawaan)
        : bawaan(),
      m.peta_normal
        ? this.ambil(m.peta_normal, async () => siapkan(await this.pemuat.loadAsync(m.peta_normal!), false)).catch(serat)
        : serat(),
    ])
    return {
      warna, normal, mode: m.mode_ulang, ulang_m: m.ukuran_ulang_cm / 100,
      ulangNormal_m: m.peta_normal ? null : linen ? 0.06 : 0.05, kuatNormal: m.peta_normal ? 0.9 : linen ? 1 : 0.35,
    }
  }

  buang() { this.simpan.forEach((j) => j.then((t) => t.dispose(), () => {})) }
}
