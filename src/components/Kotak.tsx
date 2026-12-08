// Kotak kategori untuk halaman Panduan: ketuk untuk membuka isi kategorinya.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Ikon = { d: string; fg: string; bg: string }
export const IKON_PANDUAN: Record<string, Ikon> = {
  kabah: { fg: '#1857F0', bg: '#E9F1FF', d: '<path d="M4 8l8-4 8 4v11l-8 2-8-2z"/><path d="M4 8l8 2 8-2M12 10v11M4 12.5l8 2 8-2"/>' },
  buku: { fg: '#0E7C86', bg: '#E2F6F7', d: '<path d="M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5V19c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM12 6v13.5"/>' },
  timbangan: { fg: '#5B4BDB', bg: '#EFEDFF', d: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a3 3 0 0 0 5 0zM19 7l-2.5 6a3 3 0 0 0 5 0z"/>' },
  masjid: { fg: '#1F8A5B', bg: '#E4F6EC', d: '<path d="M4 21V11a8 6 0 0 1 16 0v10zM12 5V2M9 21v-4a3 3 0 0 1 6 0v4"/>' },
  makan: { fg: '#D6453A', bg: '#FDECEA', d: '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 0-3.5 2.5-3.5 6v4H17"/>' },
  belanja: { fg: '#C7731A', bg: '#FFF2E2', d: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  lampu: { fg: '#B88A00', bg: '#FFF6D9', d: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>' },
  catatan: { fg: '#D23A6E', bg: '#FDE9F0', d: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>' },
  rute: { fg: '#3A86A8', bg: '#E5F3F9', d: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>' },
  doa: { fg: '#2D7D46', bg: '#E5F4EA', d: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>' },
  folder: { fg: '#66748F', bg: '#EEF1F6', d: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' },
}
export const URUTAN_WARNA = ['kabah', 'buku', 'timbangan', 'masjid', 'makan', 'belanja', 'rute', 'doa', 'catatan', 'lampu']
const TEBAK: [RegExp, string][] = [
  [/fiqh|fikih|hukum|larangan/i, 'timbangan'], [/urutan|umrah|umroh|manasik|tawaf|thawaf/i, 'kabah'], [/dasar|pengantar|panduan/i, 'buku'],
  [/ziarah|masjid|ibadah|sejarah/i, 'masjid'], [/kuliner|makan|minum|restoran/i, 'makan'], [/belanja|oleh|pasar|mall/i, 'belanja'],
  [/rute|transport|jalan|hotel|lokasi/i, 'rute'], [/doa|dzikir|zikir/i, 'doa'], [/tips|trik/i, 'lampu'], [/catatan|umum/i, 'catatan'],
]
/** Ikon dari nama kategori; kalau tidak cocok, bergilir sesuai urutan supaya kotaknya tetap berwarna-warni. */
export const ikonDari = (nama: string, i = 0) => TEBAK.find(([re]) => re.test(nama))?.[1] ?? URUTAN_WARNA[i % URUTAN_WARNA.length]

export function Kotak({ to, onClick, judul, sub, ikon, warna, children }: { to?: string; onClick?: () => void; judul: string; sub?: string; ikon: string; warna?: string; children?: ReactNode }) {
  const w = IKON_PANDUAN[warna ?? ikon] ?? IKON_PANDUAN.folder
  const k = { ...w, d: (IKON_PANDUAN[ikon] ?? IKON_PANDUAN.folder).d }
  const isi = (
    <>
      <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white/80" style={{ color: k.fg }} aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: k.d }} />
      </span>
      <span className="mt-auto block pt-4">
        <span className="block text-[0.98rem] leading-snug font-bold break-words text-tinta">{judul}</span>
        {sub && <span className="mt-0.5 block text-xs text-redup">{sub}</span>}
        {children}
      </span>
    </>
  )
  const cls = 'flex min-h-[8.5rem] flex-col rounded-[22px] p-4 text-left transition-transform active:scale-[0.98]'
  return to
    ? <Link to={to} className={cls} style={{ background: k.bg }}>{isi}</Link>
    : <button type="button" onClick={onClick} className={cls} style={{ background: k.bg }}>{isi}</button>
}

export function KotakTambah({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="grid min-h-[8.5rem] place-items-center rounded-[22px] border-2 border-dashed border-garis p-4 text-center text-sm font-semibold text-nabawi">
      <span><span className="block text-2xl leading-none">+</span>{label}</span>
    </button>
  )
}

/** Judul saat sebuah kategori dibuka, dengan tombol kembali ke semua kategori. */
export function KepalaKategori({ judul, sub, kembali }: { judul: string; sub?: string; kembali: () => void }) {
  return (
    <div className="mb-3">
      <button type="button" onClick={kembali} className="-ml-1 flex items-center gap-1 py-1 text-sm font-semibold text-nabawi">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
        Semua kategori
      </button>
      <h2 className="mt-1 text-[1.35rem] font-bold tracking-tight">{judul}</h2>
      {sub && <p className="text-sm text-redup">{sub}</p>}
    </div>
  )
}
