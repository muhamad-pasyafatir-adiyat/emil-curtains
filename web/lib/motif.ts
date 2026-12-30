/**
 * Corak bawaan, dipakai selama toko belum mengunggah foto kainnya.
 * Satu ubin 100×100 yang menyambung di tepi; tinta memakai warna yang diberikan.
 */
const DAUN = "M0 -26C13 -15 15 6 0 26C-15 6 -13 -15 0 -26Z"

/** Gambar yang melewati tepi ubin diulang di sisi seberang agar menyambung. */
function sambung(x: number, y: number, isi: string) {
  let s = ""
  for (const dx of [-100, 0, 100]) for (const dy of [-100, 0, 100]) {
    const [a, b] = [x + dx, y + dy]
    if (a > -45 && a < 145 && b > -45 && b < 145) s += `<g transform="translate(${a} ${b})">${isi}</g>`
  }
  return s
}

const putar = (n: number, isi: string) =>
  Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${isi}</g>`).join("")

const daunBesar = (sudut: number, skala: number) =>
  `<g transform="rotate(${sudut}) scale(${skala})"><path d="${DAUN}" opacity=".75"/><path d="M0 -26V34M0 -12L8 -17M0 -12L-8 -17M0 0L11 -7M0 0L-11 -7M0 11L9 4M0 11L-9 4" fill="none" stroke="TINTA" stroke-width="1.1"/></g>`

const bunga = (s: number) =>
  `<g transform="scale(${s})">${putar(6, '<ellipse cy="-9" rx="4.6" ry="8"/>')}<circle r="3.4" fill="none" stroke="TINTA" stroke-width="1.6"/></g>`

const UBIN: Record<string, string> = {
  "garis-vertikal": `<rect x="8" width="44" height="100"/><rect x="66" width="3" height="100"/><rect x="82" width="3" height="100"/>`,
  "garis-horizontal": `<rect y="8" width="100" height="44"/><rect y="72" width="100" height="4"/>`,
  bunga: [
    sambung(26, 28, bunga(1.35)), sambung(76, 74, bunga(1.1)),
    sambung(74, 24, `<g transform="rotate(38) scale(.5)"><path d="${DAUN}" opacity=".7"/></g>`),
    sambung(24, 78, `<g transform="rotate(-42) scale(.55)"><path d="${DAUN}" opacity=".7"/></g>`),
    sambung(50, 52, `<circle r="2.6"/>`), sambung(0, 52, `<circle r="2"/>`),
  ].join(""),
  geometris: `<path d="M50 4L96 50L50 96L4 50Z" fill="none" stroke="TINTA" stroke-width="5"/><path d="M50 30L70 50L50 70L30 50Z"/>` +
    sambung(0, 0, `<path d="M0 -18L18 0L0 18L-18 0Z"/>`),
  "daun-tropis": [
    sambung(24, 26, daunBesar(28, 1.15)), sambung(72, 34, daunBesar(-38, 1)),
    sambung(38, 76, daunBesar(-68, 1.05)), sambung(86, 82, daunBesar(16, 1.1)),
  ].join(""),
  abstrak: `<path d="M-5 30C20 8 42 44 64 22S96 6 108 18V44C84 40 78 62 52 54S14 64 -5 52Z" opacity=".75"/><path d="M-5 78C22 66 34 92 58 80S90 74 106 86V104H-5Z" opacity=".5"/><circle cx="74" cy="66" r="9"/><path d="M8 12C28 2 44 8 58 2" fill="none" stroke="TINTA" stroke-width="3"/>`,
  linen: Array.from({ length: 10 }, (_, i) =>
    `<rect x="${i * 10}" width="${3 + (i * 7) % 4}" height="100" opacity="${0.16 + ((i * 3) % 5) * 0.05}"/><rect y="${i * 10 + 2}" width="100" height="${3 + (i * 5) % 4}" opacity="${0.14 + ((i * 7) % 5) * 0.05}"/>`).join(""),
}

export const punyaCorak = (slug: string) => slug in UBIN
export const ubinMotif = (slug: string, tinta: string) =>
  `<g fill="${tinta}">${(UBIN[slug] ?? "").replaceAll("TINTA", tinta)}</g>`

/** Terang relatif 0–1; di bawah 0,2 corak digambar lebih terang dari kainnya. */
export function terang(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
