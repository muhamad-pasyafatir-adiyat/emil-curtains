import * as THREE from "three"
import type { Model, Motif } from "@/lib/tipe"
import type { ModulKain } from "@/lib/wasm"
import { BahanKain } from "./kain"
import { GudangTekstur } from "./tekstur"

export type Konfig = { model: Model; tembus: number; vitrase: boolean; hex: string; motif: Motif; lebar: number; tinggi: number }

// Di luar jangkauan peta bayangan selalu ada dinding, jadi anggap teduh. Tanpa ini lantai
// di kejauhan tampak tersinari matahari pada jendela lebar.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replaceAll("if ( frustumTest ) {", "if ( ! frustumTest ) shadow = 0.0;\n\t\t\tif ( frustumTest ) {")

const DERAJAT = Math.PI / 180
const PUTAR_X = 35 * DERAJAT, PUTAR_Y = 15 * DERAJAT, ZOOM = 1.8
const Z_KAIN = 0.17, Z_VITRASE = 0.055

const halus = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const campur = (a: number, b: number, t: number) => a + (b - a) * t
const jepit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const dua = (m: Model) => m === "polos" || m === "vitrase" || m === "smokring" || m === "kupu_kupu"

type Gerak = { mulai: number; ms: number; jalan: (t: number) => void; usai?: () => void }

export class Adegan {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private kamera = new THREE.PerspectiveCamera(34, 1, 0.1, 60)
  private langit = new THREE.DirectionalLight("#ffffff", 3)
  private ruang = new THREE.HemisphereLight("#ffffff", "#dcdad8", 1.5)
  private pengisi = new THREE.DirectionalLight("#ffffff", 0.8)
  private luar = new THREE.MeshBasicMaterial({ toneMapped: false })
  private bahanDinding = new THREE.MeshStandardMaterial({ color: "#e4e4e5", roughness: 0.96 })
  private bahanLantai = new THREE.MeshStandardMaterial({ color: "#cfcfd1", roughness: 0.8 })
  private bahanKusen = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 })
  private bahanRel = new THREE.MeshStandardMaterial({ color: "#3a3a3d", roughness: 0.42, metalness: 0.7 })
  private gudang = new GudangTekstur()
  private kain!: BahanKain
  private tipis!: BahanKain
  private rangka = new THREE.Group()
  private tirai = new THREE.Group()
  private gerak = new Map<string, Gerak>()
  private k: Konfig | null = null
  /** Nilai yang sedang tampil, bergerak menuju konfigurasi. */
  private s = { lebar: 2.4, tinggi: 2.6, buka: 0, malam: 0, muncul: 1 }
  private tujuan = { buka: 0, malam: 0 }
  private sudut = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 }
  private rasio = 1
  private bingkai = 0
  private terlihat = true
  private angin: boolean
  private hemat = false
  private laju = { n: 0, sejak: 0 }
  private urutanMotif = 0
  private pengamat: IntersectionObserver
  private pengukur: ResizeObserver

  constructor(private kanvas: HTMLCanvasElement, private sim: ModulKain) {
    this.renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, powerPreference: "high-performance" })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    // tanpa tone mapping supaya warna kain sedekat mungkin dengan kode warnanya
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.angin = !matchMedia("(prefers-reduced-motion: reduce)").matches

    this.langit.castShadow = true
    this.langit.shadow.mapSize.set(1024, 1024)
    this.langit.shadow.radius = 5
    this.langit.shadow.bias = -0.0002
    this.langit.shadow.normalBias = 0.02
    this.pengisi.position.set(-4, 2.6, 4.5)
    this.scene.add(this.langit, this.langit.target, this.ruang, this.pengisi, this.rangka, this.tirai)

    this.pengamat = new IntersectionObserver(([e]) => { this.terlihat = e.isIntersecting; this.minta() })
    this.pengamat.observe(kanvas)
    this.pengukur = new ResizeObserver(() => this.ubahUkuran())
    this.pengukur.observe(kanvas.parentElement!)
    document.addEventListener("visibilitychange", this.minta)
  }

  /** Memuat tekstur pertama; setelah ini adegan sudah bisa diputar. */
  async mulai(k: Konfig) {
    const corak = await this.gudang.corak(k.motif)
    const polos = await this.gudang.corak({ ...k.motif, slug: "polos", peta_corak: null, peta_normal: null, mode_ulang: "ubin", ukuran_ulang_cm: 20 })
    this.kain = new BahanKain(corak.normal, polos.warna)
    this.kain.berikut(corak); this.kain.tukar()
    this.tipis = new BahanKain(polos.normal, polos.warna)
    this.tipis.berikut(polos); this.tipis.tukar()
    Object.assign(this.tipis.bahan, { transparent: true, opacity: 0.42, depthWrite: false })
    this.tipis.bahan.color.set("#ffffff")
    this.kain.bahan.color.set(k.hex)
    this.k = k
    this.s.lebar = k.lebar; this.s.tinggi = k.tinggi
    this.bangunRuang(); this.bangunTirai(); this.cahaya(); this.ubahUkuran()
    this.renderer.compile(this.scene, this.kamera)
    this.minta()
  }

  atur(k: Konfig) {
    const l = this.k
    if (!l) return
    this.k = k
    if (k.hex !== l.hex) {
      const dari = this.kain.bahan.color.clone(), ke = new THREE.Color(k.hex)
      this.jalankan("warna", 300, (t) => this.kain.bahan.color.lerpColors(dari, ke, t))
    }
    if (k.motif !== l.motif) {
      const giliran = ++this.urutanMotif
      this.gudang.corak(k.motif).then((c) => {
        if (giliran !== this.urutanMotif) return
        this.gerak.get("motif")?.usai?.()
        this.kain.berikut(c)
        this.jalankan("motif", 250, (t) => { this.kain.u.uCampur.value = t }, () => this.kain.tukar())
      })
    }
    if (k.model !== l.model || k.vitrase !== l.vitrase || k.tembus !== l.tembus) {
      // gorden baru ditarik masuk dari tepi; kamera tidak bergerak
      this.jalankan("model", 500, (t) => { this.s.muncul = t; this.bangunTirai(); this.cahaya() })
    }
    if (k.lebar !== l.lebar || k.tinggi !== l.tinggi) {
      const [a, b] = [this.s.lebar, this.s.tinggi]
      this.jalankan("ukuran", 200, (t) => {
        this.s.lebar = campur(a, k.lebar, t); this.s.tinggi = campur(b, k.tinggi, t)
        this.bangunRuang(); this.bangunTirai(); this.cahaya()
      })
    }
  }

  buka(ya: boolean) {
    this.tujuan.buka = ya ? 1 : 0
    const a = this.s.buka
    this.jalankan("buka", 1200, (t) => { this.s.buka = campur(a, this.tujuan.buka, t); this.bangunTirai(); this.cahaya() })
  }

  malam(ya: boolean) {
    this.tujuan.malam = ya ? 1 : 0
    const a = this.s.malam
    this.jalankan("malam", 600, (t) => { this.s.malam = campur(a, this.tujuan.malam, t); this.cahaya() })
  }

  putar(dx: number, dy: number) {
    this.sudut.tx = jepit(this.sudut.tx + dx, -PUTAR_X, PUTAR_X)
    this.sudut.ty = jepit(this.sudut.ty + dy, -PUTAR_Y, PUTAR_Y)
    this.minta()
  }
  perbesar(kali: number) { this.sudut.tz = jepit(this.sudut.tz * kali, 1, ZOOM); this.minta() }
  awal() { Object.assign(this.sudut, { tx: 0, ty: 0, tz: 1 }); this.minta() }

  // ───── geometri ─────

  private get puncak() { return this.sill + this.s.tinggi }
  /** Jendela tinggi berdiri di lantai, jendela pendek menggantung setinggi mata. */
  private get sill() { return jepit(2.15 - this.s.tinggi, 0.06, 1.05) }

  private kosongkan(g: THREE.Group) {
    g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose() } })
    g.clear()
  }

  private kotak(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, b: THREE.Material, bayang = false) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), b)
    m.position.set(x, y, z)
    m.castShadow = bayang; m.receiveShadow = true
    g.add(m)
    return m
  }

  private bangunRuang() {
    const { lebar: L, tinggi: T } = this.s
    const g = this.rangka, y0 = this.sill, y1 = this.puncak, W = 64, H = 26
    this.kosongkan(g)
    // empat bidang dinding mengelilingi lubang jendela
    const d = this.bahanDinding
    this.kotak(g, (W - L) / 2, H, 0.2, -(W + L) / 4, H / 2, -0.1, d, true)
    this.kotak(g, (W - L) / 2, H, 0.2, (W + L) / 4, H / 2, -0.1, d, true)
    this.kotak(g, L, H - y1, 0.2, 0, (H + y1) / 2, -0.1, d, true)
    this.kotak(g, L, y0, 0.2, 0, y0 / 2, -0.1, d, true)
    const lantai = new THREE.Mesh(new THREE.PlaneGeometry(W, 24), this.bahanLantai)
    lantai.rotation.x = -Math.PI / 2; lantai.position.z = 11.8; lantai.receiveShadow = true
    g.add(lantai)
    this.kotak(g, W, 0.09, 0.015, 0, 0.045, 0.008, this.bahanKusen)

    const f = 0.055, z = -0.12, k = this.bahanKusen
    this.kotak(g, L, f, 0.09, 0, y1 - f / 2, z, k, true); this.kotak(g, L, f, 0.09, 0, y0 + f / 2, z, k, true)
    const daun = Math.max(1, Math.round(L / 0.85))
    for (let i = 0; i <= daun; i++) this.kotak(g, f, T, 0.09, jepit(-L / 2 + (L / daun) * i, -L / 2 + f / 2, L / 2 - f / 2), y0 + T / 2, z, k, true)

    const luar = new THREE.Mesh(new THREE.PlaneGeometry(L, T), this.luar)
    luar.position.set(0, y0 + T / 2, -0.17)
    const warna = new Float32Array([0.42, 0.62, 0.84, 0.42, 0.62, 0.84, 0.86, 0.92, 0.96, 0.86, 0.92, 0.96])
    luar.geometry.setAttribute("color", new THREE.BufferAttribute(warna, 3))
    this.luar.vertexColors = true
    g.add(luar)

    // jauh di luar, supaya seluruh dinding yang menghalangi masuk ke kamera bayangan
    const sasaran = this.langit.target.position.set(0, y0 * 0.5, 1.2)
    this.langit.position.set(L * 0.35 + 0.6, y1 + 3.4, -4.6).sub(sasaran).normalize().multiplyScalar(26).add(sasaran)
    const c = this.langit.shadow.camera, r = Math.max(L * 0.62 + 0.6, T * 0.8)
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 6; c.far = 46
    c.updateProjectionMatrix()
    for (const b of [this.kain, this.tipis]) { b.u.uJendela.value.set(-L / 2, L / 2, y0, y1); b.u.uPuncak.value = y1 }
    this.posisiKamera()
  }

  private panel(lebar: number, tinggi: number, model: Model, rapat: number, bahan: BahanKain) {
    const p = this.sim.hitung_lipatan(lebar, tinggi, model, rapat)
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(p.posisi, 3))
    g.setAttribute("normal", new THREE.BufferAttribute(p.normal, 3))
    const uv = p.uv
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    g.setIndex(new THREE.BufferAttribute(p.indeks, 1))
    const m = new THREE.Mesh(g, bahan.bahan)
    m.frustumCulled = false
    m.userData = { jumlah: p.jumlah, jadi: p.posisi[p.posisi.length - 3], kain: uv[uv.length - 2] }
    p.free()
    return m
  }

  private bangunTirai() {
    const k = this.k!, g = this.tirai
    const L = this.s.lebar + 0.16, T = this.s.tinggi + 0.1, atas = this.puncak + 0.06
    // saat jenis berganti, gorden baru bergerak dari rapat ke posisi semestinya
    const buka = campur(1, this.s.buka, this.s.muncul)
    this.kosongkan(g)
    const b = this.kain
    b.u.uPita.value = 0; b.u.uGeser.value = 0
    const sheer = k.model === "vitrase", zebra = k.model === "zebra"
    if (b.bahan.transparent !== (sheer || zebra)) { b.bahan.transparent = sheer || zebra; b.bahan.needsUpdate = true }
    b.bahan.opacity = sheer ? 0.62 : 1
    b.bahan.depthWrite = !sheer
    b.bahan.roughness = k.model === "wooden" ? 0.5 : 0.86
    const bayang = k.tembus < 50

    if (k.vitrase) {
      for (const s of [-1, 1]) {
        const v = this.panel(L / 2, T - 0.02, "vitrase", 0, this.tipis)
        v.scale.set(-s, 1, 0.32); v.position.set((s * L) / 2, atas - 0.01, Z_VITRASE); v.renderOrder = 1
        g.add(v)
      }
      this.batang(L, atas, Z_VITRASE, 0.007)
    }

    if (dua(k.model)) {
      const pipa = k.model === "smokring"
      for (const s of [-1, 1]) {
        const p = this.panel(L / 2 + 0.02, T, k.model, buka, b)
        p.scale.x = -s; p.position.set((s * L) / 2, atas + (pipa ? 0.045 : 0), Z_KAIN)
        p.castShadow = bayang; p.receiveShadow = !sheer; p.renderOrder = 2
        g.add(p)
        b.ukuran(p.userData.kain, T)
        if (pipa) this.ring(p, s, L, atas)
      }
      this.batang(L + 0.12, atas, Z_KAIN, pipa ? 0.016 : 0.009, pipa)
      if (!pipa) this.kotak(g, L + 0.1, 0.022, 0.03, 0, atas + 0.012, Z_KAIN, this.bahanRel, true)
    } else if (k.model === "vertical" || k.model === "wooden") {
      this.bilah(L, T, atas, buka, k.model, b)
    } else {
      b.ukuran(L, T)
      if (zebra) {
        // paruh awal menyejajarkan jalur bening, paruh akhir menggulung kain
        b.u.uPita.value = 0.15
        const naik = jepit((buka - 0.4) / 0.6, 0, 1)
        const depan = this.panel(L, T, "roller", naik, b)
        depan.position.set(-L / 2, atas, 0.1); depan.castShadow = true; depan.renderOrder = 3
        const belakang = this.panel(L, T, "roller", naik, b)
        const uv = belakang.geometry.getAttribute("uv")
        const geser = 0.075 * (1 - jepit(buka / 0.4, 0, 1))
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + geser)
        belakang.position.set(-L / 2, atas, 0.075); belakang.renderOrder = 2
        g.add(belakang, depan)
        this.kotak(g, L + 0.01, 0.026, 0.03, 0, atas - T * (1 - 0.88 * naik), 0.09, this.bahanRel, true)
      } else {
        const p = this.panel(L, T, k.model, buka, b)
        p.position.set(-L / 2, atas, 0.09); p.castShadow = true; p.receiveShadow = true
        g.add(p)
        if (k.model === "roller") this.kotak(g, L, 0.024, 0.016, 0, atas - T * (1 - 0.88 * buka), 0.09, this.bahanRel, true)
      }
      this.kotak(g, L + 0.05, 0.085, 0.1, 0, atas + 0.03, 0.075, k.model === "roman" ? this.bahanRel : this.bahanKusen, true)
    }
    this.renderer.shadowMap.needsUpdate = true
  }

  private batang(L: number, y: number, z: number, r: number, hias = false) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 14), this.bahanRel)
    m.rotation.z = Math.PI / 2; m.position.set(0, y, z); m.castShadow = true
    this.tirai.add(m)
    if (hias) for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), this.bahanRel)
      b.position.set(s * (L / 2 + 0.02), y, z); this.tirai.add(b)
    }
    const n = Math.max(2, Math.ceil(L / 1.6) + 1)
    if (r > 0.008) for (let i = 0; i < n; i++)
      this.kotak(this.tirai, 0.018, 0.03, z, -L / 2 + 0.12 + ((L - 0.24) / (n - 1)) * i, y + 0.008, z / 2, this.bahanRel)
  }

  /** Ring logam di tiap persilangan lipatan dengan pipa. */
  private ring(p: THREE.Mesh, s: number, L: number, y: number) {
    const n = p.userData.jumlah * 2, m = new THREE.InstancedMesh(new THREE.TorusGeometry(0.024, 0.006, 6, 14), this.bahanRel, n)
    const o = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      o.position.set((s * L) / 2 - s * ((i + 0.5) / n) * p.userData.jadi, y, Z_KAIN)
      o.rotation.y = Math.PI / 2 + (i % 2 ? 0.6 : -0.6)
      o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    this.tirai.add(m)
  }

  private bilah(L: number, T: number, atas: number, buka: number, model: "vertical" | "wooden", b: BahanKain) {
    const tegak = model === "vertical"
    const w = tegak ? 0.089 : 0.05, langkah = tegak ? 0.08 : 0.043
    const n = Math.max(3, Math.round((tegak ? L : T - 0.06) / langkah))
    const geo = tegak ? new THREE.BoxGeometry(w, T - 0.04, 0.002) : new THREE.BoxGeometry(L, w, 0.003)
    const uv = geo.getAttribute("uv")
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (tegak ? w : L), (1 - uv.getY(i)) * (tegak ? T : w))
    b.ukuran(L, T)
    const m = new THREE.InstancedMesh(geo, b.bahan, n), o = new THREE.Object3D()
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true
    // dua tahap seperti aslinya: putar bilah dulu, baru dikumpulkan
    const putar = jepit(buka / 0.45, 0, 1), kumpul = halus(jepit((buka - 0.35) / 0.65, 0, 1))
    for (let i = 0; i < n; i++) {
      const p = (i + 0.5) / n
      if (tegak) {
        o.position.set(-L / 2 + campur(p * L, 0.04 + i * 0.012, kumpul), atas - T / 2, 0.11)
        o.rotation.set(0, campur(0.42, 1.45, putar), 0)
      } else {
        const turun = 0.05 + p * (T - 0.08)
        o.position.set(0, atas - campur(turun, 0.05 + i * 0.0045, kumpul), 0.075)
        o.rotation.set(campur(-0.5, -Math.PI / 2 + 0.05, putar), 0, 0)
      }
      o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    }
    this.tirai.add(m)
    this.kotak(this.tirai, L + 0.04, tegak ? 0.045 : 0.06, tegak ? 0.06 : 0.07, 0, atas + 0.01, tegak ? 0.11 : 0.075, tegak ? this.bahanKusen : b.bahan, true)
    if (!tegak) {
      const bawah = campur(T - 0.03, 0.06 + n * 0.0045, kumpul), pita = Math.max(2, Math.round(L / 0.9))
      this.kotak(this.tirai, L, 0.018, 0.05, 0, atas - bawah, 0.075, b.bahan, true)
      for (let i = 0; i < pita; i++) this.kotak(this.tirai, 0.004, bawah, 0.004, -L / 2 + (L / pita) * (i + 0.5), atas - bawah / 2, 0.104, this.bahanKusen)
    }
  }

  private cahaya() {
    const k = this.k!, { malam: m } = this.s
    const buka = campur(1, this.s.buka, this.s.muncul) * 0.8
    // seberapa banyak cahaya luar yang sampai ke ruangan
    const lolos = buka + (1 - buka) * (k.tembus / 100) * 0.9
    // tanpa bayangan, cahaya langit akan menembus dinding; redupkan
    this.langit.intensity = campur(3.4, 0.12, m) * (this.hemat ? 0.12 : 1)
    this.langit.color.set("#fff8ee").lerp(new THREE.Color("#8fa6d8"), m)
    this.ruang.intensity = campur(1.75 + 0.45 * lolos, 1.05, m)
    this.ruang.color.set("#f7f9ff").lerp(new THREE.Color("#fff0db"), m)
    this.pengisi.intensity = campur(1.6 + 0.2 * lolos, 1.25, m)
    this.pengisi.color.set("#ffffff").lerp(new THREE.Color("#ffebd0"), m)
    this.luar.color.set("#ffffff").lerp(new THREE.Color("#141c30"), m)
    this.kain.u.uTembus.value = (k.tembus / 100) * campur(0.42, 0, m)
    this.tipis.u.uTembus.value = campur(0.3, 0, m)
  }

  // ───── kamera & bingkai ─────

  private ubahUkuran() {
    const w = this.kanvas.parentElement!
    if (!w.clientWidth || !w.clientHeight) return
    this.renderer.setSize(w.clientWidth, w.clientHeight, false)
    this.rasio = w.clientWidth / w.clientHeight
    this.posisiKamera(); this.minta()
  }

  private posisiKamera() {
    const { lebar: L, tinggi: T } = this.s, { x, y, z } = this.sudut
    const tg = Math.tan((this.kamera.fov / 2) * DERAJAT)
    const jarak = Math.max((T + 0.75) / 2 / tg, (L + 0.9) / 2 / (tg * this.rasio), 2.4) / z
    const pusat = new THREE.Vector3(0, this.sill + T / 2 + 0.02, 0.1)
    this.kamera.aspect = this.rasio
    this.kamera.position.set(
      pusat.x + Math.sin(x) * Math.cos(y) * jarak,
      Math.max(0.15, pusat.y + Math.sin(y) * jarak),
      pusat.z + Math.cos(x) * Math.cos(y) * jarak,
    )
    this.kamera.lookAt(pusat)
    this.kamera.updateProjectionMatrix()
  }

  private jalankan(nama: string, ms: number, jalan: (t: number) => void, usai?: () => void) {
    this.gerak.set(nama, { mulai: performance.now(), ms, jalan, usai })
    this.minta()
  }

  private minta = () => {
    if (!this.bingkai && this.k && this.terlihat && !document.hidden) {
      this.laju = { n: 0, sejak: performance.now() }
      this.bingkai = requestAnimationFrame(this.gambar)
    }
  }

  private gambar = (kini: number) => {
    this.bingkai = 0
    for (const [nama, g] of this.gerak) {
      const t = jepit((kini - g.mulai) / g.ms, 0, 1)
      g.jalan(halus(t))
      if (t >= 1) { if (this.gerak.get(nama) === g) this.gerak.delete(nama); g.usai?.() }
    }
    const a = this.sudut
    let bergerak = this.gerak.size > 0
    for (const [n, t] of [["x", "tx"], ["y", "ty"], ["z", "tz"]] as const) {
      const beda = a[t] - a[n]
      if (Math.abs(beda) > 0.0004) { a[n] += beda * 0.2; bergerak = true } else a[n] = a[t]
    }
    this.posisiKamera()
    const berangin = this.angin && !this.hemat
    this.kain.u.uWaktu.value = this.tipis.u.uWaktu.value = (kini / 1000) % 6
    const lembut = this.k && (dua(this.k.model) ? 1 : 0)
    this.kain.u.uAngin.value = berangin ? lembut || 0 : 0
    this.tipis.u.uAngin.value = berangin ? 0.7 : 0
    this.renderer.render(this.scene, this.kamera)
    this.kanvas.dataset.segitiga = String(this.renderer.info.render.triangles)

    this.laju.n++
    const lama = kini - this.laju.sejak
    if (lama > 2000) {
      const bps = (this.laju.n * 1000) / lama
      this.kanvas.dataset.bps = bps.toFixed(0)
      if (bps < 24 && !this.hemat) {
        // perangkat kewalahan: bayangan dan angin dimatikan
        this.hemat = true
        this.kanvas.dataset.hemat = "ya"
        this.renderer.shadowMap.enabled = false
        this.langit.castShadow = false
        this.cahaya()
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
        this.ubahUkuran()
      }
      this.laju = { n: 0, sejak: kini }
    }
    if ((bergerak || (berangin && !this.hemat)) && this.terlihat && !document.hidden) this.bingkai = requestAnimationFrame(this.gambar)
  }

  buang() {
    cancelAnimationFrame(this.bingkai)
    this.k = null
    this.pengamat.disconnect(); this.pengukur.disconnect()
    document.removeEventListener("visibilitychange", this.minta)
    this.kosongkan(this.rangka); this.kosongkan(this.tirai)
    this.kain?.buang(); this.tipis?.buang(); this.gudang.buang()
    for (const b of [this.luar, this.bahanDinding, this.bahanLantai, this.bahanKusen, this.bahanRel]) b.dispose()
    this.renderer.dispose()
  }
}
