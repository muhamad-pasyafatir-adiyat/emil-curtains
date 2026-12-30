import type { Model } from "@/lib/tipe"
import { terang, ubinMotif } from "@/lib/motif"

type Kain = { model: Model; hex: string; motif?: string; corak?: string | null }

/** Panel berlipat antara x0 dan x1; tiap lipatan satu bidang dengan gradasi sendiri. */
export function lipatanSvg(x0: number, x1: number, y0: number, y1: number, n: number, mekar = 0) {
  const w = (x1 - x0) / n
  let d = ""
  for (let i = 0; i < n; i++) {
    const goyang = Math.sin(i * 2.3) * w * 0.06
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w]
    const [c, e] = [a + (i ? goyang : -mekar), b + (i < n - 1 ? Math.sin((i + 1) * 2.3) * w * 0.06 : mekar)]
    d += `M${a.toFixed(1)} ${y0}L${b.toFixed(1)} ${y0}L${e.toFixed(1)} ${y1}Q${((c + e) / 2).toFixed(1)} ${y1 + w * 0.22} ${c.toFixed(1)} ${y1}Z`
  }
  return d
}

/** Bayangan lipatan, berulang tepat selebar satu lipatan. */
export function Lekuk({ id, x0, w, hex, tegak = true }: { id: string; x0: number; w: number; hex: string; tegak?: boolean }) {
  const g = terang(hex) < 0.2
  const arah = tegak ? { x1: x0, x2: x0 + w, y1: 0, y2: 0 } : { x1: 0, x2: 0, y1: x0, y2: x0 + w }
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" spreadMethod="repeat" {...arah}>
      <stop offset="0" stopColor="#000" stopOpacity={g ? 0.5 : 0.34} />
      <stop offset=".24" stopColor="#000" stopOpacity=".06" />
      <stop offset=".48" stopColor="#fff" stopOpacity={g ? 0.2 : 0.28} />
      <stop offset=".74" stopColor="#000" stopOpacity=".07" />
      <stop offset="1" stopColor="#000" stopOpacity={g ? 0.5 : 0.34} />
    </linearGradient>
  )
}

/** Isi <defs> untuk satu kain: ubin corak. */
export function DefsKain({ id, hex, motif, corak, ubin = 60 }: { id: string; hex: string; motif?: string; corak?: string | null; ubin?: number }) {
  const gelap = terang(hex) < 0.2
  return (
    <>
      <pattern id={`${id}-m`} width={ubin} height={ubin} patternUnits="userSpaceOnUse" viewBox="0 0 100 100" preserveAspectRatio="none">
        {corak ? (
          <image href={corak} width="100" height="100" preserveAspectRatio="none" style={{ mixBlendMode: "multiply" }} />
        ) : (
          <g opacity={gelap ? 0.2 : 0.24} dangerouslySetInnerHTML={{ __html: ubinMotif(motif ?? "polos", gelap ? "#fff" : "#000") }} />
        )}
      </pattern>
    </>
  )
}

const L = 300, T = 330, ATAS = 12

/** Gambar diam sebuah gorden di depan jendela. Dirender di server, juga pengganti preview 3D. */
export function IlustrasiGorden({ model, hex, motif = "polos", corak, vitrase, id, className, rel = true, judul }: Kain & {
  id: string; vitrase?: boolean; className?: string; rel?: boolean; judul?: string
}) {
  const m = `url(#${id}-m)`
  const panel = (x0: number, x1: number, n: number, { y0 = ATAS, y1 = 306, mekar = 0, o = 1, warna = hex, polos = false } = {}) => {
    const d = lipatanSvg(x0, x1, y0, y1, n, mekar), g = `${id}-l${x0}${polos ? "v" : ""}`
    return <g key={g} opacity={o}><defs><Lekuk id={g} x0={x0} w={(x1 - x0) / n} hex={warna} /></defs><path d={d} fill={warna} />{!polos && <path d={d} fill={m} />}<path d={d} fill={`url(#${g})`} /></g>
  }
  const bilah = (n: number, buat: (i: number) => React.ReactNode) => Array.from({ length: n }, (_, i) => <g key={i}>{buat(i)}</g>)

  let isi: React.ReactNode
  switch (model) {
    case "vitrase":
      isi = <>{panel(14, 150, 13, { o: 0.78 })}{panel(150, 286, 13, { o: 0.78 })}</>
      break
    case "smokring":
      isi = <>
        {panel(14, 112, 5, { y0: ATAS - 6, mekar: 3 })}{panel(188, 286, 5, { y0: ATAS - 6, mekar: 3 })}
        {[0, 1, 2, 3, 4].flatMap((i) => [23.8 + i * 19.6, 197.8 + i * 19.6]).map((x) => (
          <ellipse key={x} cx={x} cy={ATAS + 4} rx="4" ry="6" fill="none" stroke="#9a9a9e" strokeWidth="2.4" />
        ))}
      </>
      break
    case "kupu_kupu":
      isi = <>
        {panel(20, 106, 9, { mekar: 9 })}{panel(194, 280, 9, { mekar: 9 })}
        <path d="M20 34H106M194 34H280" stroke="#000" strokeOpacity=".28" strokeWidth="2" />
      </>
      break
    case "roman":
      isi = bilah(5, (i) => {
        const y = ATAS + i * 37, h = i === 4 ? 46 : 42
        return <><rect x="26" y={y} width="248" height={h} fill={hex} /><rect x="26" y={y} width="248" height={h} fill={m} />
          <rect x="26" y={y + h - 9} width="248" height="9" fill="#000" opacity=".2" /><rect x="26" y={y} width="248" height="10" fill="#fff" opacity=".14" /></>
      })
      break
    case "roller":
      isi = <>
        <rect x="28" y={ATAS} width="244" height="206" fill={hex} /><rect x="28" y={ATAS} width="244" height="206" fill={m} />
        <rect x="28" y={ATAS} width="244" height="12" fill="#000" opacity=".22" /><rect x="26" y="215" width="248" height="7" rx="2" fill={hex} /><rect x="26" y="215" width="248" height="7" rx="2" fill="#000" opacity=".28" />
        <path d="M282 14V236" stroke="#9a9a9e" strokeWidth="1.6" strokeDasharray="2 2" />
      </>
      break
    case "vertical":
      isi = <>
        <defs><Lekuk id={`${id}-b`} x0={24} w={19.4} hex={hex} /></defs>
        {[hex, m, `url(#${id}-b)`].map((f) => <path key={f} fill={f} d={Array.from({ length: 13 }, (_, i) => `M${25 + i * 19.4} ${ATAS}h17.4v288h-17.4Z`).join("")} />)}
      </>
      break
    case "zebra":
      isi = <>{bilah(9, (i) => <><rect x="28" y={ATAS + i * 24} width="244" height="13" fill={hex} /><rect x="28" y={ATAS + i * 24} width="244" height="13" fill={m} />
        <rect x="28" y={ATAS + i * 24 + 13} width="244" height="11" fill={hex} opacity=".32" /></>)}
        <rect x="26" y="228" width="248" height="7" rx="2" fill="#77777b" /></>
      break
    case "wooden":
      isi = <>{bilah(22, (i) => <><rect x="28" y={ATAS + 6 + i * 12.6} width="244" height="9.6" rx="1.2" fill={hex} /><rect x="28" y={ATAS + 12.4 + i * 12.6} width="244" height="3.2" rx="1" fill="#000" opacity=".26" /></>)}
        <path d="M74 14V296M226 14V296" stroke="#000" strokeOpacity=".35" strokeWidth="3" /></>
      break
    default:
      isi = <>{panel(14, 108, 7, { mekar: 3 })}{panel(192, 286, 7, { mekar: 3 })}</>
  }

  return (
    <svg viewBox={`0 0 ${L} ${T}`} className={className} role={judul ? "img" : undefined} aria-label={judul} aria-hidden={judul ? undefined : true}>
      <defs>
        <DefsKain id={id} hex={hex} motif={motif} corak={corak} />
        <linearGradient id={`${id}-k`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#dfe8ef" /><stop offset="1" stopColor="#fbfcfd" /></linearGradient>
      </defs>
      <rect x="36" y="24" width="228" height="262" fill="#fff" stroke="#c9c9cd" />
      <path d="M44 32h102v246H44ZM154 32h102v246H154Z" fill={`url(#${id}-k)`} stroke="#d5d5d9" />
      {vitrase && panel(34, 266, 22, { y1: 300, o: 0.62, warna: "#ffffff", polos: true })}
      {isi}
      {rel && <rect x="4" y={ATAS - 6} width="292" height="7" rx="3.5" className="fill-rel" />}
    </svg>
  )
}
