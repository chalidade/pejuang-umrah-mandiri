const idr = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
const sar = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

export const rupiah = (n: number) => idr.format(Math.round(n))
export const riyal = (n: number) => `${sar.format(n)} SAR`
export const dolar = (n: number) => `${sar.format(n)} USD`
/** Nominal dalam mata uangnya sendiri. */
export const nominal = (n: number, mata: 'IDR' | 'SAR' | 'USD') => (mata === 'SAR' ? riyal(n) : mata === 'USD' ? dolar(n) : rupiah(n))

export function jutaan(n: number) {
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`
  return rupiah(n)
}

/** Versi paling ringkas untuk kotak kecil: Rp1,5 jt · Rp150 rb · Rp900 */
export function ringkas(n: number) {
  if (Math.abs(n) >= 1_000_000) return jutaan(n)
  if (Math.abs(n) >= 1_000) return `Rp${(n / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`
  return rupiah(n)
}

// Tanggal lokal perangkat (bukan UTC), supaya catatan lewat tengah malam WIB tidak mundur sehari
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function daysUntil(date?: string) {
  if (!date) return undefined
  const ms = Date.parse(date) - Date.parse(today())
  return Math.round(ms / 86_400_000)
}

export function tanggal(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function parseAngka(v: string) {
  const n = Number(v.replace(/[^\d]/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** Rapikan ketikan nominal jadi "1.000.000" (desimal pakai koma, maks 2 angka: "12,50"). */
export function ketikNominal(v: string) {
  const bersih = v.replace(/[^\d,]/g, '')
  const [bulat = '', ...sisa] = bersih.split(',')
  const angka = bulat.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return sisa.length ? `${angka || '0'},${sisa.join('').slice(0, 2)}` : angka
}
