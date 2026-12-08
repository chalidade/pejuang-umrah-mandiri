// Umroh bareng lewat server: satu kunci Pro = satu grup.
// Setiap akun Google yang login dan memakai kunci Pro yang sama otomatis satu grup,
// dan setiap catatan (setoran, pengeluaran, checklist, langkah, biaya, info perjalanan) disinkronkan.
// Kirim: beberapa detik setelah ada perubahan di HP ini. Tarik: tiap 20 detik saat aplikasi terbuka.
// Aturan gabung sama dengan sync.ts: per catatan, yang paling baru menang.
import { useSyncExternalStore } from 'react'
import { db } from '../db'
import { PREP_STEPS } from '../data/steps'
import { nominal, rupiah } from './format'
import { gabungIsi, kemas, type Isi, type IsiSebagian } from './sync'
import { kunciLisensi, useLisensi } from './lisensi'
import { AKUN_AKTIF, useAkun } from './akun'

const API = (import.meta.env.VITE_LISENSI_API ?? '').replace(/\/+$/, '')
const K = 'pum-grup'
const TARIK_TIAP = 20_000
const KIRIM_JEDA = 3_000
const BATCH = 250

export type Anggota = { sub: string; nama: string | null; foto: string | null; bergabung: number }
export type InfoGrup = { id: string; anggota: Anggota[]; maksAnggota: number; seq: number; saya: string }
export type Riwayat = { seq: number; oleh: string; tabel: string | null; aksi: string; ringkas: string; waktu: number; nama: string | null; foto: string | null }

type Simpan = { id: string; seq: number; jejak: Record<string, string>; trip?: Record<string, unknown>; baru: number; terakhir: number }
type Status = 'mati' | 'diam' | 'sinkron' | 'gagal'
type State = { grup: InfoGrup | null; status: Status; pesan?: string; baru: number; terakhir: number }

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* mode privat */ } },
  del: (k: string) => { try { localStorage.removeItem(k) } catch { /* mode privat */ } },
}
const bacaSimpan = (): Simpan | null => { try { return JSON.parse(ls.get(K) ?? 'null') } catch { return null } }
let simpan = bacaSimpan()
const tulisSimpan = (s: Simpan | null) => { simpan = s; if (s) ls.set(K, JSON.stringify(s)); else ls.del(K) }

let state: State = { grup: null, status: 'mati', baru: simpan?.baru ?? 0, terakhir: simpan?.terakhir ?? 0 }
const subs = new Set<() => void>()
const setState = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()) }
export const useGrup = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)

function sesi(): { sesi: string; nama: string; foto?: string } | null {
  try { return JSON.parse(ls.get('pum-akun') ?? 'null') } catch { return null }
}
const bisa = () => AKUN_AKTIF && !!sesi()?.sesi && !!kunciLisensi() && navigator.onLine

async function panggil(path: string, init: RequestInit = {}) {
  const s = sesi()
  let res: Response
  try {
    res = await fetch(API + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s?.sesi ?? ''}`, ...(init.headers ?? {}) } })
  } catch { throw new Error('Tidak bisa terhubung. Pastikan ada internet.') }
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(j.error ?? 'Server sedang bermasalah.'), { status: res.status })
  return j
}

// ── Catatan lokal sebagai daftar (tabel, uid, data, diperbarui) ───────────
type Rek = { tabel: string; uid: string; data: Record<string, unknown>; diperbarui: number }
function daftar(isi: Isi): Rek[] {
  const out: Rek[] = []
  const { updatedAt, ...trip } = isi.trip
  if (updatedAt) out.push({ tabel: 'trip', uid: 'trip', data: trip, diperbarui: updatedAt })
  for (const s of isi.steps) if (s.updatedAt) out.push({ tabel: 'steps', uid: s.id, data: s as unknown as Record<string, unknown>, diperbarui: s.updatedAt })
  const tab = (tabel: string, xs: { uid: string; updatedAt: number }[] | undefined) =>
    (xs ?? []).forEach((r) => out.push({ tabel, uid: r.uid, data: r as unknown as Record<string, unknown>, diperbarui: r.updatedAt }))
  tab('checklist', isi.checklist); tab('expenses', isi.expenses); tab('deposits', isi.deposits); tab('costs', isi.costs); tab('categories', isi.categories); tab('catatan', isi.catatan)
  return out
}
function hash(s: string) {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + s.length.toString(36)
}
const kunciRek = (r: { tabel: string; uid: string }) => `${r.tabel}:${r.uid}`
/** Jejak = hash seluruh isi ~ hash isi tanpa urutan; dipakai untuk tahu perubahan yang hanya mengubah urutan. */
const jejakDari = (data: Record<string, unknown>) => {
  const { order: _o, updatedAt: _u, ...isi } = data
  return `${hash(JSON.stringify(data))}~${hash(JSON.stringify(isi))}`
}
const hanyaUrutan = (lama: string | undefined, baru: string) => !!lama && lama.includes('~') && lama.split('~')[1] === baru.split('~')[1]

// ── Kalimat riwayat ───────────────────────────────────────────────────────
const LABEL_TRIP: Record<string, string> = {
  name: 'nama perjalanan', departDate: 'tanggal berangkat', returnDate: 'tanggal pulang', travelers: 'jumlah jamaah',
  savingsTarget: 'target tabungan', sarRate: 'kurs riyal', hotelMakkah: 'hotel Makkah', hotelMadinah: 'hotel Madinah', lamaHari: 'lama perjalanan', usdRate: 'kurs dolar', mataUang: 'mata uang', profilBiaya: 'pilihan estimasi hemat/nyaman',
}
const q = (s: unknown) => `"${String(s ?? '').slice(0, 60)}"`
function kalimat(r: Rek, baru: boolean, tripLama?: Record<string, unknown>): { aksi: string; ringkas: string } {
  const d = r.data as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const hapus = !!d.deleted
  const aksi = hapus ? 'hapus' : baru ? 'tambah' : 'ubah'
  switch (r.tabel) {
    case 'trip': {
      const beda = Object.keys(LABEL_TRIP).filter((k) => JSON.stringify(d[k] ?? null) !== JSON.stringify(tripLama?.[k] ?? null))
      return { aksi: 'ubah', ringkas: `mengubah ${beda.length ? beda.map((k) => LABEL_TRIP[k]).join(', ') : 'info perjalanan'}` }
    }
    case 'steps': {
      const judul = d.title || PREP_STEPS.find((s) => s.id === r.uid)?.title || 'langkah persiapan'
      if (hapus) return { aksi, ringkas: `menghapus langkah ${q(judul)}` }
      if (d.custom && baru) return { aksi, ringkas: `menambah langkah ${q(judul)}` }
      return { aksi, ringkas: d.done ? `menandai ${q(judul)} selesai` : `memperbarui langkah ${q(judul)}` }
    }
    case 'checklist':
      if (d.kelompok) return { aksi, ringkas: hapus ? `menghapus kategori ${q(d.group)}` : baru ? `menambah kategori ${q(d.group)}` : `mengubah kategori ${q(d.group)}` }
      if (hapus) return { aksi, ringkas: `menghapus barang ${q(d.label)}` }
      if (d.custom && baru) return { aksi, ringkas: `menambah barang ${q(d.label)}` }
      return { aksi, ringkas: d.done ? `mencentang ${q(d.label)}` : `membatalkan centang ${q(d.label)}` }
    case 'expenses': {
      const n = nominal(Number(d.amount) || 0, d.currency === 'SAR' || d.currency === 'USD' ? d.currency : 'IDR')
      if (hapus) return { aksi, ringkas: `menghapus pengeluaran ${q(d.title)}` }
      return { aksi, ringkas: baru ? `mencatat pengeluaran ${q(d.title)} · ${n}` : `mengubah pengeluaran ${q(d.title)} · ${n}` }
    }
    case 'deposits': {
      const n = rupiah(Number(d.amount) || 0)
      return { aksi, ringkas: hapus ? `menghapus setoran ${n}` : baru ? `menabung ${n}` : `mengubah setoran ${n}` }
    }
    case 'costs':
      return { aksi, ringkas: hapus ? `menghapus pos biaya ${q(d.label)}` : baru && !d.hemat && !d.nyaman ? `menambah pos biaya ${q(d.label)}` : `mengubah biaya ${q(d.label)}` }
    case 'catatan':
      if (d.kategoriSaja) return { aksi, ringkas: hapus ? `menghapus kategori panduan ${q(d.kategori)}` : baru ? `menambah kategori panduan ${q(d.kategori)}` : `mengubah kategori panduan ${q(d.kategori)}` }
      return { aksi, ringkas: hapus ? `menghapus catatan ${q(d.judul)}` : baru ? `menambah catatan panduan ${q(d.judul)}` : `mengubah catatan ${q(d.judul)}` }
    case 'categories':
      return { aksi, ringkas: hapus ? `menghapus kategori ${q(d.name)}` : baru ? `menambah kategori ${q(d.name)}` : `mengubah kategori ${q(d.name)}` }
  }
  return { aksi, ringkas: 'mengubah data' }
}

// ── Sinkron ───────────────────────────────────────────────────────────────
let infoTerakhir = 0
let berjalan: Promise<void> | null = null
let lagi = false
/** Tarik perubahan dari grup, lalu kirim perubahan di HP ini. */
export function sinkronGrup(): Promise<void> {
  if (berjalan) { lagi = true; return berjalan }
  berjalan = jalan().finally(() => { berjalan = null; if (lagi) { lagi = false; void sinkronGrup() } })
  return berjalan
}

async function jalan() {
  if (henti || !bisa()) { setState({ status: state.grup ? 'diam' : 'mati' }); return }
  setState({ status: 'sinkron', pesan: undefined })
  try {
    // 1. masuk grup milik kunci Pro ini
    const s = sesi()!
    let g = state.grup
    if (!g || !simpan || Date.now() - infoTerakhir > 10 * 60_000) {
      const r = await panggil('/grup', { method: 'POST', body: JSON.stringify({ kunci: kunciLisensi(), nama: s.nama, foto: s.foto }) })
      g = r.grup as InfoGrup
      infoTerakhir = Date.now()
    }
    let awal = false
    if (!simpan || simpan.id !== g.id) { tulisSimpan({ id: g.id, seq: 0, jejak: {}, baru: 0, terakhir: 0 }); awal = true }
    const sm = simpan!

    // 2. tarik
    let lanjut = true
    let dariLain = 0
    const ditarik = new Set<string>()
    while (lanjut) {
      const t = await panggil(`/grup/tarik?sejak=${sm.seq}`)
      const isi: IsiSebagian = {}
      for (const x of t.rekaman as (Rek & { oleh: string; seq: number })[]) {
        ditarik.add(kunciRek(x))
        if (x.oleh !== g.saya && x.seq > sm.seq && !awal) dariLain++
        // baru bergabung: info perjalanan yang sudah ada di grup dipakai, bukan isian HP ini
        if (x.tabel === 'trip') isi.trip = { ...(x.data as object), updatedAt: awal ? Date.now() : x.diperbarui }
        else ((isi as Record<string, unknown[]>)[x.tabel] ??= []).push(x.data)
      }
      if (t.rekaman.length) await gabungIsi(isi, 'bagi')
      sm.seq = t.seq
      lanjut = !!t.lagi
    }

    // 3. kirim yang berubah
    const sekarang = daftar(await kemas('bagi'))
    for (const x of sekarang) if (ditarik.has(kunciRek(x))) {
      // catatan yang baru digabung dari grup: jangan dikirim balik
      sm.jejak[kunciRek(x)] = jejakDari(x.data)
      if (x.tabel === 'trip') sm.trip = x.data
    }
    const ubah = sekarang.filter((x) => sm.jejak[kunciRek(x)] !== jejakDari(x.data))
    for (let i = 0; i < ubah.length; i += BATCH) {
      const potong = ubah.slice(i, i + BATCH)
      const perubahan = potong.map((x) => {
        const k = kalimat(x, !(kunciRek(x) in sm.jejak), sm.trip)
        // hanya pindah urutan: tetap dikirim, tapi tidak muncul di Aktivitas
        return { ...x, ...k, ringkas: hanyaUrutan(sm.jejak[kunciRek(x)], jejakDari(x.data)) ? '' : k.ringkas }
      })
      const k = await panggil('/grup/kirim', { method: 'POST', body: JSON.stringify({ perubahan, awal }) })
      for (const x of potong) { sm.jejak[kunciRek(x)] = jejakDari(x.data); if (x.tabel === 'trip') sm.trip = x.data }
      void k
    }

    sm.baru = (sm.baru ?? 0) + dariLain
    sm.terakhir = Date.now()
    tulisSimpan(sm)
    setState({ grup: g, status: 'diam', baru: sm.baru, terakhir: sm.terakhir })
  } catch (e) {
    const status = (e as { status?: number }).status
    if (status === 403) { tulisSimpan(null); setState({ grup: null, status: 'mati', pesan: (e as Error).message, baru: 0 }); return }
    setState({ status: 'gagal', pesan: (e as Error).message })
  }
}

export async function riwayatGrup(sebelum?: number): Promise<{ riwayat: Riwayat[]; saya: string }> {
  return panggil(`/grup/riwayat${sebelum ? `?sebelum=${sebelum}` : ''}`)
}

export function tandaiDilihat() {
  if (simpan) { simpan.baru = 0; tulisSimpan(simpan) }
  setState({ baru: 0 })
}

/** Berhenti sinkron di akun ini (data di HP tetap). */
export async function keluarGrup() {
  await panggil('/grup/saya', { method: 'DELETE' })
  tulisSimpan(null)
  henti = true
  ls.set('pum-grup-henti', '1')
  setState({ grup: null, status: 'mati', baru: 0 })
}
let henti = ls.get('pum-grup-henti') === '1'
export const berhenti = () => henti
export const mulaiLagi = () => { henti = false; ls.del('pum-grup-henti'); infoTerakhir = 0; void sinkronGrup() }

// ── Otomatis ──────────────────────────────────────────────────────────────
let otomatis = false
let jeda: ReturnType<typeof setTimeout> | undefined
export function mulaiOtomatisGrup() {
  if (otomatis || !AKUN_AKTIF) return
  otomatis = true
  const coba = () => { if (!henti && bisa() && document.visibilityState === 'visible') void sinkronGrup() }
  setTimeout(coba, 1500)
  setInterval(coba, TARIK_TIAP)
  document.addEventListener('visibilitychange', () => { if (!henti && bisa()) void sinkronGrup() })
  window.addEventListener('online', coba)
  // perubahan lokal -> kirim beberapa detik kemudian
  const picu = () => { if (henti || !bisa()) return; clearTimeout(jeda); jeda = setTimeout(() => void sinkronGrup(), KIRIM_JEDA) }
  for (const t of [db.trip, db.steps, db.checklist, db.expenses, db.deposits, db.costs, db.categories, db.catatan]) {
    t.hook('creating', () => { picu() })
    t.hook('updating', () => { picu() })
    t.hook('deleting', () => { picu() })
  }
}

/** Status ringkas untuk UI: siap dipakai? alasan kalau belum. */
export function useSyaratGrup() {
  const { akun } = useAkun()
  const { pro } = useLisensi()
  return { akun: !!akun, pro, aktif: AKUN_AKTIF }
}
