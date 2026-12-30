// Membuat .env dari .env.example dengan rahasia acak. Tidak menimpa .env yang sudah ada.
import { randomBytes } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"

const akar = new URL("../", import.meta.url)
const acak = { DB_PASSWORD: 24, JWT_SECRET: 32, S3_ACCESS_KEY: 10, S3_SECRET_KEY: 24, OWNER_PASSWORD: 8 }
let isi = readFileSync(new URL(".env.example", akar), "utf8")
for (const [k, n] of Object.entries(acak)) isi = isi.replace(`${k}=\n`, `${k}=${randomBytes(n).toString("hex")}\n`)
isi = isi.replace("OWNER_EMAIL=\n", "OWNER_EMAIL=pemilik@emilgorden.local\n")
writeFileSync(new URL(".env", akar), isi, { flag: "wx", mode: 0o600 })
console.log(".env dibuat. Email dan kata sandi pemilik ada di dalamnya.")
