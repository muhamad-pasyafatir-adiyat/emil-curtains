import localFont from "next/font/local"

export const huruf = localFont({
  src: "../node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2",
  variable: "--huruf", weight: "200 900", display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
})
