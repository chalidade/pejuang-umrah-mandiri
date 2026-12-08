import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_TRIP, KURS_USD_BAWAAN, type MataUang, type Trip } from '../db'
import { PREP_STEPS } from '../data/steps'

export function useTrip(): Trip {
  return useLiveQuery(() => db.trip.get('main'), []) ?? DEFAULT_TRIP
}

export function useSteps() {
  const rows = useLiveQuery(() => db.steps.toArray(), []) ?? []
  return new Map(rows.map((r) => [r.id, r]))
}

export interface StepItem {
  id: string
  title: string
  when: string
  body?: string
  tips: string[]
  custom: boolean
  done: boolean
  order: number
}

/** Langkah persiapan yang tampil: bawaan yang tidak dihapus + buatan sendiri. */
/** undefined = masih memuat, null = belum pernah disimpan */
export function useTripRow(): Trip | null | undefined {
  return useLiveQuery(() => db.trip.get('main').then((t) => t ?? null), [])
}

export function useStepList(): StepItem[] {
  const status = useSteps()
  // Langkah bawaan memakai isi yang sudah diubah pengguna kalau ada
  const defaults = PREP_STEPS.map((s, i) => ({ s, i })).filter(({ s }) => !status.get(s.id)?.deleted).map(({ s, i }) => {
    const o = status.get(s.id)
    return { id: s.id, title: o?.title ?? s.title, when: o?.when ?? s.when, body: o?.body ?? s.body, tips: o?.tips ?? s.tips, custom: false, done: !!o?.done, order: o?.order ?? (i + 1) * 1000 }
  })
  const custom = [...status.values()]
    .filter((r) => r.custom && !r.deleted)
    .map((r) => ({ id: r.id, title: r.title ?? 'Langkah', when: r.when ?? '', body: r.body ?? '', tips: r.tips ?? [], custom: true, done: r.done, order: r.order ?? Number.MAX_SAFE_INTEGER }))
  // urutan: yang diatur pengguna; langkah bawaan per 1000, langkah baru (order = waktu dibuat) di akhir
  return [...defaults, ...custom].sort((a, b) => a.order - b.order)
}

/** Ubah ke rupiah dengan kurs di Pengaturan (dihitung saat ditampilkan, jadi ikut kalau kurs diubah). */
export function toIdr(amount: number, currency: MataUang, kurs: Pick<Trip, 'sarRate' | 'usdRate'>) {
  if (currency === 'SAR') return amount * kurs.sarRate
  if (currency === 'USD') return amount * (kurs.usdRate || KURS_USD_BAWAAN)
  return amount
}
