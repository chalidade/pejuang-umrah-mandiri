// Konten Panduan. Sumber utama: server (Cloudflare D1), diedit lewat Kelola konten (/kelola).
// konten.json di aplikasi hanya isi bawaan: dipakai sebelum konten server pernah terunduh.
// Konten terakhir dari server disimpan di HP, jadi Panduan tetap bisa dibaca tanpa internet.
import { useSyncExternalStore } from 'react'
import data from './konten.json'
import { cekKonten, daftarJenis, daftarKota, slug, type IbadahData, type Konten, type Produk, type TempatData, type TipData } from '../lib/konten'

export const REKOM_NOTE = 'Draf rekomendasi. Aturan, jadwal, dan harga bisa berubah, cek lagi sebelum berangkat.'

const API = (import.meta.env.VITE_LISENSI_API ?? '').replace(/\/+$/, '')
const K_CACHE = 'pum-konten-v1'
type WithId<T> = T & { id: string }
const withId = <T,>(xs: T[], nama: (x: T) => string): WithId<T>[] => xs.map((x) => ({ ...x, id: slug(nama(x)) }))

// Nilai di bawah ini diganti saat konten baru datang (ES module live binding).
export let KATEGORI_IBADAH: string[] = []
export let IBADAH: WithId<IbadahData>[] = []
export let TEMPAT: WithId<TempatData>[] = []
export let TIPS: WithId<TipData>[] = []
export let PERLENGKAPAN: Produk[] = []
export let KOTA: string[] = []
export let JENIS_TEMPAT: string[] = []

let sekarang: Konten = data as Konten
let versiServer = 0
let putaran = 0
const pendengar = new Set<() => void>()

function pasang(k: Konten) {
  sekarang = k
  KATEGORI_IBADAH = k.kategoriIbadah
  IBADAH = withId(k.ibadah, (x) => x.judul)
  TEMPAT = withId(k.tempat, (x) => x.nama)
  TIPS = withId(k.tips, (x) => x.judul)
  PERLENGKAPAN = k.perlengkapan ?? []
  KOTA = [...daftarKota(k)]
  JENIS_TEMPAT = [...daftarJenis(k)]
  putaran++
  pendengar.forEach((f) => f())
}

// mulai dari konten tersimpan di HP (kalau ada dan sehat), selain itu isi bawaan
try {
  const c = JSON.parse(localStorage.getItem(K_CACHE) ?? 'null') as { data: Konten; versi: number } | null
  if (c?.data && !cekKonten(c.data).length) { versiServer = c.versi; pasang(c.data) } else pasang(sekarang)
} catch { pasang(sekarang) }

export const kontenSekarang = () => sekarang
export const versiKonten = () => versiServer

/** Pakai di komponen yang membaca IBADAH/TEMPAT/TIPS/dll supaya ikut berganti saat konten baru datang. */
export function useKonten() {
  useSyncExternalStore((f) => { pendengar.add(f); return () => { pendengar.delete(f) } }, () => putaran)
  return sekarang
}

/** Terapkan konten (dari server atau baru diterbitkan admin) dan simpan di HP. */
export function simpanKonten(k: Konten, versi: number) {
  versiServer = versi
  try { localStorage.setItem(K_CACHE, JSON.stringify({ data: k, versi })) } catch { /* penyimpanan penuh */ }
  pasang(k)
}

let terakhirCek = 0
/** Ambil konten terbaru dari server (paling sering 1x per 5 menit). Diam kalau offline. */
export async function segarkanKonten(paksa = false) {
  if (!API || (!paksa && Date.now() - terakhirCek < 5 * 60_000)) return
  terakhirCek = Date.now()
  try {
    const r = await fetch(`${API}/konten`, { cache: 'no-store' })
    if (!r.ok) return
    const j = (await r.json()) as { data: Konten | null; versi: number }
    if (j.data && j.versi !== versiServer && !cekKonten(j.data).length) simpanKonten(j.data, j.versi)
  } catch { /* offline: pakai yang tersimpan */ }
}
