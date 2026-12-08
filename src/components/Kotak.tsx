// Kotak kategori untuk halaman Panduan: ketuk untuk membuka isi kategorinya.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Warna kotak (flat): fg untuk ikon, bg untuk latar. */
export const NADA: Record<string, { fg: string; bg: string }> = {
  biru: { fg: '#1857F0', bg: '#E9F1FF' }, toska: { fg: '#0E7C86', bg: '#E2F6F7' }, ungu: { fg: '#5B4BDB', bg: '#EFEDFF' },
  hijau: { fg: '#1F8A5B', bg: '#E4F6EC' }, merah: { fg: '#D6453A', bg: '#FDECEA' }, oranye: { fg: '#C7731A', bg: '#FFF2E2' },
  kuning: { fg: '#B88A00', bg: '#FFF6D9' }, langit: { fg: '#3A86A8', bg: '#E5F3F9' }, pink: { fg: '#D23A6E', bg: '#FDE9F0' },
  daun: { fg: '#2D7D46', bg: '#E5F4EA' }, coklat: { fg: '#8A5A2B', bg: '#F6EEE6' }, abu: { fg: '#66748F', bg: '#EEF1F6' },
}
export const KUNCI_NADA = Object.keys(NADA)

/** Bentuk ikon (garis 24×24) beserta warna bawaannya. */
export const BENTUK: Record<string, { d: string; nada: string }> = {
  kabah: { nada: 'biru', d: '<path d="M4 8l8-4 8 4v11l-8 2-8-2z"/><path d="M4 8l8 2 8-2M12 10v11M4 12.5l8 2 8-2"/>' },
  buku: { nada: 'toska', d: '<path d="M4 5.5C7 4 10 4.5 12 6c2-1.5 5-2 8-.5V19c-3-1.5-6-1-8 .5-2-1.5-5-2-8-.5zM12 6v13.5"/>' },
  timbangan: { nada: 'ungu', d: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a3 3 0 0 0 5 0zM19 7l-2.5 6a3 3 0 0 0 5 0z"/>' },
  masjid: { nada: 'hijau', d: '<path d="M4 21V11a8 6 0 0 1 16 0v10zM12 5V2M9 21v-4a3 3 0 0 1 6 0v4"/>' },
  makan: { nada: 'merah', d: '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.2 0-3.5 2.5-3.5 6v4H17"/>' },
  belanja: { nada: 'oranye', d: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  lampu: { nada: 'kuning', d: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>' },
  rute: { nada: 'langit', d: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>' },
  catatan: { nada: 'pink', d: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>' },
  doa: { nada: 'daun', d: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>' },
  gunung: { nada: 'coklat', d: '<path d="M3 20l6-11 4 6 3-4 5 9z"/><circle cx="17" cy="6" r="2"/>' },
  bintang: { nada: 'kuning', d: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' },
  kamera: { nada: 'ungu', d: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>' },
  bus: { nada: 'hijau', d: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3"/>' },
  pesawat: { nada: 'biru', d: '<path d="M3 13.5 21 6l-4 14-5-5-4 3v-5z"/>' },
  hotel: { nada: 'toska', d: '<path d="M3 20V7M3 14h18v6M21 20v-6a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="11" r="2"/>' },
  kurma: { nada: 'coklat', d: '<path d="M12 3c4 2 6 6 6 10a6 6 0 0 1-12 0c0-4 2-8 6-10z"/><path d="M12 3v4"/>' },
  bulan: { nada: 'langit', d: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>' },
  tasbih: { nada: 'daun', d: '<circle cx="12" cy="11" r="7"/><circle cx="12" cy="4" r="1.3"/><circle cx="19" cy="11" r="1.3"/><circle cx="5" cy="11" r="1.3"/><path d="M12 18v3"/>' },
  folder: { nada: 'abu', d: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' },
}
export const KUNCI_BENTUK = Object.keys(BENTUK)
export const URUTAN_WARNA = ['biru', 'toska', 'ungu', 'hijau', 'merah', 'oranye', 'langit', 'daun', 'pink', 'kuning']
const URUTAN_IKON = ['kabah', 'buku', 'timbangan', 'masjid', 'makan', 'belanja', 'rute', 'doa', 'catatan', 'lampu']
const TEBAK: [RegExp, string][] = [
  [/fiqh|fikih|hukum|larangan/i, 'timbangan'], [/urutan|umrah|umroh|manasik|tawaf|thawaf/i, 'kabah'], [/dasar|pengantar|panduan/i, 'buku'],
  [/ziarah|masjid|ibadah|sejarah/i, 'masjid'], [/kuliner|makan|minum|restoran/i, 'makan'], [/belanja|oleh|pasar|mall/i, 'belanja'],
  [/rute|transport|jalan|lokasi/i, 'rute'], [/hotel|penginapan/i, 'hotel'], [/doa|dzikir|zikir/i, 'doa'], [/tips|trik/i, 'lampu'],
  [/alam|gunung|wisata/i, 'gunung'], [/foto|spot/i, 'kamera'], [/catatan|umum/i, 'catatan'],
]
/** Ikon dari nama kategori; kalau tidak cocok, bergilir sesuai urutan supaya kotaknya tetap berwarna-warni. */
export const ikonDari = (nama: string, i = 0) => TEBAK.find(([re]) => re.test(nama))?.[1] ?? URUTAN_IKON[i % URUTAN_IKON.length]

export type Gaya = { ikon?: string; warna?: string }
/** Ikon & warna akhir: pilihan admin kalau ada, selain itu tebakan dari nama. */
export function gayaAkhir(nama: string, i: number, g?: Gaya) {
  const ikon = g?.ikon && BENTUK[g.ikon] ? g.ikon : ikonDari(nama, i)
  const warna = g?.warna && NADA[g.warna] ? g.warna : BENTUK[ikon].nada
  return { ikon, warna }
}

export function IkonBentuk({ ikon, warna, size = 22 }: { ikon: string; warna?: string; size?: number }) {
  const b = BENTUK[ikon] ?? BENTUK.folder
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={NADA[warna ?? b.nada]?.fg ?? 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: b.d }} />
  )
}

export function Kotak({ to, onClick, judul, sub, ikon, warna, children }: { to?: string; onClick?: () => void; judul: string; sub?: string; ikon: string; warna?: string; children?: ReactNode }) {
  const bentuk = BENTUK[ikon] ?? BENTUK.folder
  const k = { ...NADA[warna && NADA[warna] ? warna : bentuk.nada], d: bentuk.d }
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
