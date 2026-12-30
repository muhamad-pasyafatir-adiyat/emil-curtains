import type { Metadata } from "next"
import { Tema } from "@/components/tema"
import { huruf } from "@/lib/huruf"
import "../globals.css"

export const metadata: Metadata = { title: { default: "Dashboard | Emil Gorden", template: "%s | Dashboard Emil Gorden" }, robots: { index: false, follow: false } }

export default function TataAdmin({ children }: { children: React.ReactNode }) {
  return <html lang="id" suppressHydrationWarning className={huruf.variable}><body className="antialiased"><Tema>{children}</Tema></body></html>
}
