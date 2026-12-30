import { NextResponse, type NextRequest } from "next/server"

/** Indonesia tanpa awalan, Inggris di /en. Keduanya dilayani oleh app/[lang]. */
export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone()
  const { pathname } = url
  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next()
  if (pathname === "/id" || pathname.startsWith("/id/")) {
    url.pathname = pathname.slice(3) || "/"
    return NextResponse.redirect(url, 308)
  }
  url.pathname = `/id${pathname === "/" ? "" : pathname}`
  return NextResponse.rewrite(url)
}

export const config = { matcher: ["/((?!admin|api|_next|wasm|.*\\.[a-z0-9]+$).*)"] }
