"use client"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"

export function Tema({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
      <Toaster position="top-center" />
    </ThemeProvider>
  )
}
