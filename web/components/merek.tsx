/**
 * Tulisan merek sementara. Berkas logo asli (assets/logo-emil-gorden.png) belum diterima;
 * begitu ada, taruh di public/ dan ganti isi komponen ini saja.
 */
export function Merek() {
  return (
    <span className="judul flex items-center gap-2 text-xl whitespace-nowrap">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path d="M1 2h22v3H1z" className="fill-foreground" /><path d="M3 6h8c0 7-3 11-8 13z" className="fill-merah" /><path d="M21 6h-8c0 7 3 11 8 13z" className="fill-foreground" />
      </svg>
      Emil Gorden
    </span>
  )
}
