import Dexie, { type EntityTable } from 'dexie'

/** Field untuk data yang bisa digabung antar perangkat (lihat src/lib/sync.ts). */
export interface Synced {
  uid: string // identitas lintas perangkat
  updatedAt: number // waktu ubah terakhir, ms
  deleted?: boolean // dihapus (disimpan sebagai penanda agar hapus ikut tersinkron)
}

export interface Trip {
  id: 'main'
  name: string
  nickname?: string // nama pengguna, hanya di perangkat ini (tidak ikut sync)
  onboarded?: boolean // sudah melewati layar Mulai
  departDate?: string // YYYY-MM-DD
  returnDate?: string
  /** lama perjalanan (hari) kalau tanggal pulang belum diisi */
  lamaHari?: number
  /** pilihan estimasi biaya: hemat atau nyaman */
  profilBiaya?: 'hemat' | 'nyaman'
  travelers: number
  savingsTarget: number // IDR
  sarRate: number // IDR per 1 SAR
  usdRate?: number // IDR per 1 USD
  /** mata uang bawaan untuk pengeluaran di Tanah Suci */
  mataUang?: MataUang
  hotelMakkah?: string
  hotelMadinah?: string
  bloodType?: string
  allergies?: string
  emergencyContact?: string
  updatedAt?: number
}

export interface StepStatus {
  id: string
  done: boolean
  note?: string
  updatedAt?: number
  // langkah buatan sendiri
  custom?: boolean
  title?: string
  when?: string
  body?: string
  tips?: string[]
  order?: number
  deleted?: boolean
}

export type CostKind = 'sekali' | 'malam' | 'hari'
export type MataUang = 'IDR' | 'SAR' | 'USD'
export const KURS_USD_BAWAAN = 18400

export interface CostRow extends Synced {
  id?: number
  label: string
  hint: string
  kind: CostKind
  hemat: number
  nyaman: number
  order: number
  /** khusus 'hari': jumlah hari sendiri (kosong = ikut lama perjalanan) */
  hari?: number
  /** ikon & warna pilihan pengguna (kunci dari IKON) */
  /** warna pilihan pengguna (hex) */
  warna?: string
  icon?: string
}

/** Media di catatan panduan pribadi: link (YouTube/TikTok/Instagram/foto https) atau berkas di HP ini. */
export interface MediaCatatan {
  url?: string // link https
  mulai?: string // menit mulai video, mis. "1:06"
  berkas?: string // kunci berkas lokal (tabel berkas), hanya ada di HP yang menambahkan
  tipe?: 'foto' | 'video'
}
/** Catatan panduan pribadi (Catatanku). Ikut tersinkron; berkas foto/video dari HP tidak. */
export interface CatatanPanduan extends Synced {
  id?: number
  judul: string
  kategori: string
  isi: string
  media: MediaCatatan[]
  maps?: string
  order?: number
  /** penanda kategori kosong (bukan catatan) */
  kategoriSaja?: boolean
}
export interface BerkasLokal {
  kunci: string
  blob: Blob
  tipe: 'foto' | 'video'
  dibuat: number
}

export interface ChecklistItem extends Synced {
  id?: number
  group: string
  label: string
  done: boolean
  custom?: boolean
  /** urutan di dalam kelompok (kosong = urutan bawaan) */
  order?: number
  /** penanda kelompok kosong (bukan barang): menjaga kelompok tetap tampil walau belum ada barangnya */
  kelompok?: boolean
}

/** Kategori lama (v1–v3), tetap dibaca untuk data dan sync lama. */
export type ExpenseCategory = 'persiapan' | 'transport' | 'akomodasi' | 'makan' | 'ibadah' | 'oleh-oleh' | 'lainnya'

/** Kelompok pengeluaran:
 *  pra   = yang memberangkatkan (tiket, visa, hotel; setara biaya travel)
 *  non   = keperluan umroh (baju, makanan, obat-obatan)
 *  umroh = belanja dan biaya selama di Tanah Suci */
export type ExpensePhase = 'pra' | 'non' | 'umroh'

export interface Category extends Synced {
  id?: number
  name: string
  order: number
  /** kunci ikon dari components/IkonKategori; kosong = ditebak dari nama */
  icon?: string
}

export interface Expense extends Synced {
  id?: number
  title: string
  amount: number
  currency: MataUang
  category?: ExpenseCategory
  phase?: ExpensePhase
  categoryUid?: string
  date: string
}

export interface Deposit extends Synced {
  id?: number
  amount: number
  date: string
  note?: string
}

export const db = new Dexie('umroh-mandiri') as Dexie & {
  trip: EntityTable<Trip, 'id'>
  steps: EntityTable<StepStatus, 'id'>
  checklist: EntityTable<ChecklistItem, 'id'>
  catatan: EntityTable<CatatanPanduan, 'id'>
  berkas: EntityTable<BerkasLokal, 'kunci'>
  expenses: EntityTable<Expense, 'id'>
  deposits: EntityTable<Deposit, 'id'>
  costs: EntityTable<CostRow, 'id'>
  categories: EntityTable<Category, 'id'>
}

db.version(1).stores({
  trip: 'id',
  steps: 'id',
  checklist: '++id, group',
  expenses: '++id, date, category',
  deposits: '++id, date',
})

export const newUid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`)
export const stamp = () => ({ uid: newUid(), updatedAt: Date.now() })
export const defaultUid = (group: string, label: string) => `default:${group}:${label}`

// v2: uid + updatedAt supaya data dua perangkat bisa digabung tanpa server
db.version(2)
  .stores({
    checklist: '++id, group, uid',
    expenses: '++id, date, category, uid',
    deposits: '++id, date, uid',
  })
  .upgrade(async (tx) => {
    await tx
      .table('checklist')
      .toCollection()
      .modify((r) => {
        r.uid ??= r.custom ? newUid() : defaultUid(r.group, r.label)
        r.updatedAt ??= r.done || r.custom ? Date.now() : 0
      })
    for (const t of ['expenses', 'deposits']) {
      await tx
        .table(t)
        .toCollection()
        .modify((r) => {
          r.uid ??= newUid()
          r.updatedAt ??= Date.now()
        })
    }
  })

// v3: pos estimasi biaya bisa ditambah/dihapus
db.version(3).stores({ costs: '++id, uid, order' })

// v4: pengeluaran dikelompokkan (pra/non/umroh) dan kategorinya bisa dikelola sendiri
export const DEFAULT_CATEGORIES: [string, string][] = [
  ['tiket', 'Tiket pesawat'],
  ['visa', 'Visa & dokumen'],
  ['hotel', 'Hotel'],
  ['transport', 'Transportasi'],
  ['makan', 'Makan & minum'],
  ['perlengkapan', 'Perlengkapan'],
  ['kesehatan', 'Kesehatan'],
  ['ibadah', 'Ibadah'],
  ['oleh-oleh', 'Oleh-oleh'],
  ['lainnya', 'Lainnya'],
]
export const categoryUid = (key: string) => `default:cat:${key}`
const LEGACY: Record<ExpenseCategory, [string, ExpensePhase]> = {
  persiapan: ['visa', 'pra'],
  transport: ['transport', 'umroh'],
  akomodasi: ['hotel', 'umroh'],
  makan: ['makan', 'umroh'],
  ibadah: ['ibadah', 'umroh'],
  'oleh-oleh': ['oleh-oleh', 'umroh'],
  lainnya: ['lainnya', 'umroh'],
}
/** Lengkapi pengeluaran lama (tanpa kelompok/kategori baru). */
export function normalizeExpense<T extends Expense>(e: T): T {
  if (e.phase && e.categoryUid) return e
  const [key, phase] = LEGACY[e.category ?? 'lainnya'] ?? ['lainnya', 'umroh']
  return { ...e, phase: e.phase ?? phase, categoryUid: e.categoryUid ?? categoryUid(key) }
}
export const defaultCategories = (): Category[] => DEFAULT_CATEGORIES.map(([k, name], i) => ({ uid: categoryUid(k), name, order: i, updatedAt: 0 }))

db.version(4)
  .stores({ categories: '++id, uid, order', expenses: '++id, date, uid, phase' })
  .upgrade(async (tx) => {
    await tx.table('categories').bulkAdd(defaultCategories())
    await tx
      .table('expenses')
      .toCollection()
      .modify((e) => Object.assign(e, normalizeExpense(e)))
  })
// v5: catatan panduan pribadi + berkas foto/video lokal
db.version(5).stores({ catatan: '++id, uid, kategori', berkas: 'kunci' })

db.on('ready', async () => {
  if ((await db.categories.count()) === 0) await db.categories.bulkAdd(defaultCategories())
})

export const DEFAULT_TRIP: Trip = {
  id: 'main',
  name: 'Umroh pertamaku',
  travelers: 1,
  savingsTarget: 30_000_000,
  sarRate: 4900,
  usdRate: KURS_USD_BAWAAN,
}

export async function getTrip(): Promise<Trip> {
  return (await db.trip.get('main')) ?? DEFAULT_TRIP
}

export async function saveTrip(patch: Partial<Trip>) {
  const current = await getTrip()
  await db.trip.put({ ...current, ...patch, id: 'main', updatedAt: Date.now() })
}

/** Hapus yang ikut tersinkron: baris ditandai, bukan dibuang. */
export const softDelete = (table: 'checklist' | 'expenses' | 'deposits' | 'costs' | 'categories', id: number) => db[table].update(id, { deleted: true, updatedAt: Date.now() })
