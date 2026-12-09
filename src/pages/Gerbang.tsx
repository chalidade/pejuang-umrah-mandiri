// Gerbang aplikasi (full premium): penjelasan aplikasi -> 4 layar fitur -> masukkan kunci lisensi / beli.
// Tampil selama HP ini belum punya lisensi aktif. Setelah aktif, lanjut ke perkenalan (nama, tanggal, dst).
import { useEffect, useState, type ReactNode } from 'react'
import { Arrow, Skyline } from './Onboarding'
import { TombolGoogle } from '../components/Akun'
import { AKUN_AKTIF } from '../lib/akun'
import { BELI_URL, aktivasi, kunciLisensi } from '../lib/lisensi'

const HARGA: string = import.meta.env.VITE_LISENSI_HARGA || 'Rp 79.000'
const WA: string = (import.meta.env.VITE_LISENSI_WA ?? '').replace(/\D/g, '').replace(/^0/, '62')
const linkWa = (teks: string) => `https://wa.me/${WA}?text=${encodeURIComponent(teks)}`
const API = (import.meta.env.VITE_LISENSI_API ?? '').replace(/\/+$/, '')
const K_PESANAN = 'pum-pesanan'
const LINK_BELI = BELI_URL || (WA ? linkWa('Assalamualaikum, saya mau beli lisensi Pejuang Umrah Mandiri.') : '')

function Titik({ i, n, terang }: { i: number; n: number; terang?: boolean }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6' : 'w-1.5'} ${terang ? (k === i ? 'bg-white' : 'bg-white/40') : k === i ? 'bg-nabawi' : 'bg-langit'}`} />
      ))}
    </div>
  )
}

function Centang({ className = 'text-nabawi' }: { className?: string }) {
  return (
    <svg className={`mt-0.5 shrink-0 ${className}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Layar fitur: ilustrasi UI di atas, teks + tombol di bawah. */
function Fitur({ i, judul, isi, poin, children, lanjut, lewati }: { i: number; judul: string; isi: string; poin: string[]; children: ReactNode; lanjut: () => void; lewati: () => void }) {
  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col bg-marmer">
      <div className="flex items-center justify-between px-6 pt-5">
        <Titik i={i} n={4} />
        <button onClick={lewati} className="text-sm font-semibold text-redup">Lewati</button>
      </div>
      <div className="relative mx-5 mt-5 overflow-hidden rounded-[28px] bg-batu px-5 pt-6 pb-5">{children}</div>
      <div className="flex flex-1 flex-col px-6 pt-6">
        <h1 className="text-[1.9rem] leading-[1.1] font-extrabold tracking-tight">{judul}</h1>
        <p className="mt-2.5 text-[1rem] leading-relaxed text-redup">{isi}</p>
        <ul className="mt-4 space-y-2 text-[0.97rem]">
          {poin.map((p) => <li key={p} className="flex gap-2"><Centang />{p}</li>)}
        </ul>
        <button onClick={lanjut} className="mt-auto mb-7 w-full rounded-2xl bg-nabawi py-4 text-[1.05rem] font-bold text-white">Lanjut</button>
      </div>
    </div>
  )
}

const Kartu = ({ className = '', children }: { className?: string; children: ReactNode }) => (
  <div className={`rounded-2xl bg-white p-3.5 shadow-[0_6px_18px_rgba(11,31,75,0.08)] ${className}`}>{children}</div>
)

export default function Gerbang() {
  // kembali dari halaman bayar BorderPay (?bayar=<ref>) atau ada pesanan yang belum selesai: langsung ke layar aktivasi
  const [s, setS] = useState(() => (new URLSearchParams(location.search).get('bayar') || localStorage.getItem(K_PESANAN) ? 5 : 0))
  const nav = { lanjut: () => { setS((x) => x + 1); window.scrollTo(0, 0) }, lewati: () => setS(5) }

  if (s === 0) {
    return (
      <div className="pt-safe pb-safe relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden bg-nabawi px-6 text-white">
        <div className="absolute top-[12%] right-8 h-20 w-20 rounded-full bg-emas" aria-hidden />
        <div className="relative mt-[34%]">
          <p className="flex items-center gap-2.5 text-[0.95rem] font-semibold text-white/90">
            <img src={`${import.meta.env.BASE_URL}logo/simbol-di-biru.svg`} alt="" className="h-9 w-9" />
            Pejuang Umrah
          </p>
          <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-extrabold">Umroh mandiri, nggak pakai ribet.</h1>
          <p className="mt-4 max-w-[32ch] text-[1.02rem] leading-relaxed text-white/85">Teman perjalananmu dari rupiah pertama yang ditabung sampai tahallul di Tanah Suci.</p>
          <p className="tulis mt-6 flex -rotate-3 items-end gap-1 text-[1.6rem] !text-[#FFE08A]" aria-hidden>
            lihat isinya dulu, yuk
            <Arrow />
          </p>
        </div>
        <Skyline className="h-[120px]" />
        <div className="relative mt-auto mb-8">
          <button onClick={nav.lanjut} className="w-full rounded-2xl bg-white py-4 text-[1.05rem] font-bold text-nabawi shadow-[0_10px_24px_rgba(0,0,0,0.18)]">Lihat isinya</button>
          <button onClick={nav.lewati} className="mt-3 w-full py-2 text-center text-sm font-semibold text-white/90 underline">Sudah punya kunci lisensi?</button>
        </div>
      </div>
    )
  }

  if (s === 1) {
    return (
      <Fitur {...nav} i={0} judul="Semua persiapan, satu per satu" isi="Dari paspor sampai tukar riyal. Kamu selalu tahu langkah berikutnya."
        poin={['10 langkah persiapan dengan panduan', 'Checklist barang bawaan yang bisa ditambah', 'Hitung mundur hari keberangkatan']}>
        <Kartu className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-redup">Menuju Tanah Suci</p>
            <p className="text-[1.6rem] leading-none font-extrabold">42 <span className="text-base font-bold">hari lagi</span></p>
          </div>
          <div className="relative grid h-14 w-14 place-items-center rounded-full" style={{ background: 'conic-gradient(#1857f0 0 70%, #e9f1ff 70% 100%)' }}>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-sm font-bold">7/10</span>
          </div>
        </Kartu>
        <Kartu className="space-y-2.5">
          {[['Paspor', true], ['Visa umroh', true], ['Tiket pesawat', true], ['Hotel Makkah & Madinah', false], ['Asuransi perjalanan', false]].map(([t, ok]) => (
            <div key={String(t)} className="flex items-center gap-2.5 text-[0.93rem]">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-[0.7rem] font-bold ${ok ? 'bg-nabawi text-white' : 'border-2 border-langit'}`}>{ok ? '✓' : ''}</span>
              <span className={ok ? 'text-redup line-through' : 'font-semibold'}>{t}</span>
            </div>
          ))}
        </Kartu>
      </Fitur>
    )
  }

  if (s === 2) {
    return (
      <Fitur {...nav} i={1} judul="Tahu persis butuh berapa" isi="Hitung biaya umroh mandiri, kejar target tabungan, catat pengeluaran di sana dalam riyal atau rupiah."
        poin={['Kalkulator biaya hemat atau nyaman', 'Target tabungan dengan progres', 'Catatan pengeluaran per kategori']}>
        <Kartu className="mb-3">
          <p className="text-xs text-redup">Estimasi total · 2 orang</p>
          <p className="text-[1.7rem] leading-tight font-extrabold">Rp 58,4 jt</p>
          <div className="mt-2 flex gap-1.5 text-[0.7rem] font-semibold">
            <span className="rounded-full bg-nabawi-muda px-2 py-1 text-nabawi">Tiket 22 jt</span>
            <span className="rounded-full bg-emas-muda px-2 py-1">Hotel 18 jt</span>
            <span className="rounded-full bg-batu px-2 py-1">Visa 7 jt</span>
          </div>
        </Kartu>
        <div className="grid grid-cols-2 gap-3">
          <Kartu>
            <p className="text-xs text-redup">Tabungan</p>
            <p className="text-xl font-extrabold">60%</p>
            <div className="mt-2 h-2 rounded-full bg-batu"><div className="h-2 w-[60%] rounded-full bg-emas" /></div>
            <p className="mt-1.5 text-[0.7rem] text-redup">Rp 35 jt dari 58,4 jt</p>
          </Kartu>
          <Kartu>
            <p className="text-xs text-redup">Pengeluaran hari ini</p>
            <p className="text-xl font-extrabold">SAR 86</p>
            <p className="mt-2 flex items-center gap-1.5 text-[0.75rem]"><span className="h-2 w-2 rounded-full bg-emas" />Makan · SAR 45</p>
            <p className="flex items-center gap-1.5 text-[0.75rem]"><span className="h-2 w-2 rounded-full bg-nabawi" />Transport · SAR 41</p>
          </Kartu>
        </div>
      </Fitur>
    )
  }

  if (s === 3) {
    return (
      <Fitur {...nav} i={2} judul="Tenang saat beribadah" isi="Panduan umroh langkah demi langkah di saku, tetap bisa dibuka tanpa internet."
        poin={['Doa Arab, latin, dan artinya + video', 'Penghitung putaran tawaf dan sa\'i', 'Kartu darurat & alamat hotel berbahasa Arab']}>
        <Kartu className="mb-3">
          <p className="text-xs font-semibold text-nabawi">Tawaf · doa di antara rukun Yamani dan Hajar Aswad</p>
          <p dir="rtl" className="mt-2 font-[Amiri] text-[1.35rem] leading-loose">رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً</p>
          <p className="text-[0.8rem] text-redup italic">Rabbanā ātinā fid-dunyā ḥasanah…</p>
        </Kartu>
        <Kartu className="flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-nabawi text-white">
            <span className="text-center leading-none"><span className="block text-2xl font-extrabold">3</span><span className="text-[0.65rem]">dari 7</span></span>
          </div>
          <div>
            <p className="font-bold">Putaran tawaf</p>
            <p className="text-sm text-redup">Ketuk setiap melewati Hajar Aswad</p>
          </div>
        </Kartu>
      </Fitur>
    )
  }

  if (s === 4) {
    return (
      <Fitur {...nav} i={3} judul="Berdua, selalu sama" isi="Satu rencana untuk kamu dan partner. Setiap perubahan otomatis muncul di HP masing-masing."
        poin={['Sinkron otomatis di 2 HP', 'Lihat aktivitas partner', 'Data aman tercadang di akun Google']}>
        <div className="mb-3 flex items-center justify-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-nabawi text-lg font-bold text-white ring-4 ring-white">R</span>
          <svg width="56" height="20" viewBox="0 0 56 20" fill="none" stroke="#1857f0" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M2 6h48l-5-4M54 14H6l5 4" /></svg>
          <span className="grid h-12 w-12 place-items-center rounded-full bg-emas text-lg font-bold text-tinta ring-4 ring-white">A</span>
        </div>
        <Kartu className="divide-y divide-garis p-0">
          {[['A', 'Andi', 'menabung Rp 500.000', 'bg-emas text-tinta'], ['R', 'Rina', 'mencentang "Kain ihram 2 helai"', 'bg-nabawi text-white'], ['A', 'Andi', 'mencatat pengeluaran "Zamzam" · SAR 12', 'bg-emas text-tinta']].map(([h, n, t, c], k) => (
            <div key={k} className="flex items-center gap-2.5 px-3.5 py-2.5 text-[0.85rem]">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${c}`}>{h}</span>
              <span className="min-w-0"><b>{n}</b> {t}</span>
            </div>
          ))}
        </Kartu>
      </Fitur>
    )
  }

  return <Aktivasi kembali={() => setS(0)} />
}

type Pesanan = { ref: string; pay_url?: string }
const bacaPesanan = (): Pesanan | null => {
  const dariUrl = new URLSearchParams(location.search).get('bayar')
  let simpan: Pesanan | null = null
  try { simpan = JSON.parse(localStorage.getItem(K_PESANAN) ?? 'null') } catch { /* rusak */ }
  return dariUrl ? (simpan?.ref === dariUrl ? simpan : { ref: dariUrl }) : simpan
}

/** Menunggu pembayaran BorderPay lunas, lalu kunci lisensi langsung diaktifkan di HP ini. */
function MenungguBayar({ pesanan, batal }: { pesanan: Pesanan; batal: () => void }) {
  const [info, setInfo] = useState<{ status: string; kunci: string | null } | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let hidup = true
    const cek = async () => {
      try {
        const r = await fetch(`${API}/beli/${encodeURIComponent(pesanan.ref)}`, { cache: 'no-store' })
        const j = await r.json()
        if (!hidup) return
        if (!r.ok) { setErr(j.error ?? 'Pesanan tidak ditemukan.'); return }
        setInfo(j)
        if (j.kunci) {
          try { await aktivasi(j.kunci) } catch (e) { setErr((e as Error).message); return }
          localStorage.removeItem(K_PESANAN)
          history.replaceState(null, '', location.pathname)
          return
        }
      } catch { /* offline: coba lagi */ }
      if (hidup) t = setTimeout(cek, 4000)
    }
    let t = setTimeout(cek, 0)
    return () => { hidup = false; clearTimeout(t) }
  }, [pesanan.ref])
  const kedaluwarsa = info?.status === 'expired' || info?.status === 'failed'
  return (
    <section className="mt-5 rounded-2xl border border-nabawi/25 bg-nabawi-muda p-4">
      {info?.kunci ? (
        <>
          <p className="font-bold">Pembayaran diterima. Alhamdulillah!</p>
          <p className="mt-1 text-sm">Kunci lisensimu (simpan baik-baik, juga untuk HP partner):</p>
          <p className="mt-2 rounded-xl bg-white px-3 py-2.5 text-center font-mono text-lg font-bold tracking-wider select-all">{info.kunci}</p>
          <p className="mt-2 text-sm text-redup">{err || 'Mengaktifkan di HP ini…'}</p>
        </>
      ) : kedaluwarsa ? (
        <>
          <p className="font-bold">Tagihan sudah kedaluwarsa</p>
          <p className="mt-1 text-sm text-redup">Belum ada pembayaran masuk. Buat tagihan baru kalau mau lanjut beli.</p>
          <button onClick={batal} className="mt-3 w-full rounded-xl bg-nabawi py-3 font-bold text-white">Buat tagihan baru</button>
        </>
      ) : (
        <>
          <p className="font-bold">Menunggu pembayaran…</p>
          <p className="mt-1 text-sm text-redup">Selesaikan pembayaran {HARGA} di halaman BorderPay. Begitu lunas, kunci lisensi muncul di sini dan langsung aktif.</p>
          {err && <p role="alert" className="mt-2 text-sm text-bata">{err}</p>}
          {pesanan.pay_url && <a href={pesanan.pay_url} className="mt-3 block w-full rounded-xl bg-nabawi py-3 text-center font-bold text-white">Buka halaman pembayaran</a>}
          <button onClick={batal} className="mt-2 w-full py-2 text-sm font-semibold text-redup">Batalkan</button>
        </>
      )}
    </section>
  )
}

/** Isi nama & WhatsApp, lalu diarahkan ke halaman bayar BorderPay (QRIS, VA, e-wallet). */
function FormBeli({ onTutup }: { onTutup: () => void }) {
  const [nama, setNama] = useState('')
  const [wa, setWa] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const bayar = async () => {
    setBusy(true); setErr('')
    try {
      const r = await fetch(`${API}/beli`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama, wa }) })
      const j = await r.json().catch(() => ({}))
      if (r.status === 503 && LINK_BELI) { location.href = LINK_BELI; return }
      if (!r.ok) throw new Error(j.error ?? 'Tagihan belum bisa dibuat. Coba lagi.')
      localStorage.setItem(K_PESANAN, JSON.stringify(j))
      location.href = j.pay_url
    } catch (e) { setErr((e as Error).message === 'Failed to fetch' ? 'Tidak ada internet. Periksa koneksi lalu coba lagi.' : (e as Error).message); setBusy(false) }
  }
  const input = 'mt-1 w-full rounded-xl border-0 bg-white px-3.5 py-3 text-tinta placeholder:text-redup/60'
  return (
    <div className="relative mt-4 space-y-3 rounded-xl bg-white/12 p-3.5">
      <label className="block text-sm font-semibold">Nama<input className={input} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap" autoComplete="name" /></label>
      <label className="block text-sm font-semibold">Nomor WhatsApp<input className={input} value={wa} onChange={(e) => setWa(e.target.value)} placeholder="0812 3456 7890" inputMode="tel" autoComplete="tel" /></label>
      <p className="text-xs text-white/80">Untuk kirim ulang kunci kalau kamu butuh bantuan.</p>
      {err && <p role="alert" className="rounded-lg bg-white px-3 py-2 text-sm text-bata">{err}</p>}
      <button onClick={bayar} disabled={busy || !nama.trim() || wa.replace(/\D/g, '').length < 9} className="w-full rounded-xl bg-white py-3.5 font-bold text-nabawi disabled:opacity-60">{busy ? 'Membuat tagihan…' : `Bayar ${HARGA}`}</button>
      <button onClick={onTutup} className="w-full py-1 text-sm font-semibold text-white/85">Batal</button>
    </div>
  )
}

function Aktivasi({ kembali }: { kembali: () => void }) {
  const [pesanan, setPesanan] = useState<Pesanan | null>(bacaPesanan)
  const [beli, setBeli] = useState(false)
  const [kunci, setKunci] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [google, setGoogle] = useState(false)
  const aktifkan = async () => {
    setBusy(true); setErr('')
    try { await aktivasi(kunci) } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const siap = kunci.replace(/[^a-z0-9]/gi, '').length >= 12
  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col bg-marmer px-5">
      <button onClick={kembali} className="mt-5 flex items-center gap-1 self-start text-sm font-semibold text-nabawi">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
        Kembali
      </button>
      <h1 className="mt-4 text-[1.9rem] leading-tight font-extrabold tracking-tight">Mulai perjalananmu</h1>
      <p className="mt-2 text-[0.98rem] leading-relaxed text-redup">Masukkan kunci lisensi untuk membuka Pejuang Umrah Mandiri.</p>
      {pesanan && <MenungguBayar pesanan={pesanan} batal={() => { localStorage.removeItem(K_PESANAN); history.replaceState(null, '', location.pathname); setPesanan(null); setBeli(true) }} />}

      <section className="mt-5 rounded-2xl border border-garis bg-white p-4">
        <label className="text-sm font-semibold" htmlFor="kunci">Kunci lisensi</label>
        <input id="kunci" value={kunci} onChange={(e) => setKunci(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && siap && !busy) void aktifkan() }}
          placeholder="PUM-ABCD-EFGH-JKLM" autoCapitalize="characters" autoComplete="off" spellCheck={false}
          className="mt-1.5 w-full rounded-xl border border-garis bg-white px-3.5 py-3 font-mono text-[1.05rem] tracking-wider uppercase placeholder:text-redup/50" />
        {err && <p role="alert" className="mt-2.5 rounded-xl border border-bata/30 bg-bata/5 px-3 py-2.5 text-sm text-bata">{err}</p>}
        <button onClick={aktifkan} disabled={!siap || busy} className="mt-3 w-full rounded-xl bg-nabawi py-3.5 font-bold text-white disabled:opacity-50">{busy ? 'Mengaktifkan…' : 'Aktifkan'}</button>
        <p className="mt-2 text-center text-xs text-redup">Aktivasi butuh internet sekali. Setelah itu tetap jalan tanpa internet.</p>
        {AKUN_AKTIF && (google ? (
          <div className="mt-3 border-t border-garis pt-3">
            <p className="mb-2 text-sm text-redup">Masuk dengan akun Google yang dulu kamu pakai. Lisensi dan datamu dikembalikan.</p>
            <TombolGoogle onHasil={() => { if (!kunciLisensi()) setErr('Akun ini belum menyimpan lisensi. Masukkan kunci lisensimu di atas.') }} />
          </div>
        ) : (
          <p className="mt-2.5 text-center text-sm text-redup">Sudah pernah aktif? <button onClick={() => setGoogle(true)} className="font-semibold text-nabawi underline">Pulihkan dengan Google</button></p>
        ))}
      </section>

      <div className="my-5 flex items-center gap-3 text-sm text-redup"><span className="h-px flex-1 bg-garis" />belum punya kunci?<span className="h-px flex-1 bg-garis" /></div>

      <section className="relative overflow-hidden rounded-[22px] bg-nabawi p-5 text-white">
        <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-emas" aria-hidden />
        <p className="relative text-sm font-semibold text-white/85">Pejuang Umrah Pro</p>
        {HARGA && <p className="relative mt-1 text-[2.1rem] leading-none font-extrabold">{HARGA}</p>}
        <p className="relative mt-1.5 text-sm text-white/85">Sekali bayar, dipakai seumur hidup. Untuk 2 HP: kamu dan partner.</p>
        <ul className="relative mt-4 space-y-1.5 text-[0.93rem]">
          {['Semua fitur persiapan, biaya, dan panduan', 'Umroh bareng dengan partner', 'Cadangan data & update gratis'].map((t) => (
            <li key={t} className="flex gap-2"><Centang className="text-[#FFE08A]" />{t}</li>
          ))}
        </ul>
        {beli ? <FormBeli onTutup={() => setBeli(false)} /> : API ? (
          <button onClick={() => setBeli(true)} className="relative mt-5 block w-full rounded-xl bg-white py-3.5 text-center font-bold text-nabawi">Beli sekarang</button>
        ) : LINK_BELI ? (
          <a href={LINK_BELI} target="_blank" rel="noreferrer" className="relative mt-5 block w-full rounded-xl bg-white py-3.5 text-center font-bold text-nabawi">Beli sekarang</a>
        ) : (
          <p className="relative mt-5 rounded-xl bg-white/15 px-3 py-2.5 text-sm">Untuk membeli, hubungi tim Pejuang Umrah.</p>
        )}
        <p className="relative mt-2 text-center text-xs text-white/75">Bayar pakai QRIS, transfer bank (VA), atau e-wallet. Kunci langsung muncul setelah lunas.</p>
      </section>
      {WA ? (
        <p className="mt-4 mb-6 text-center text-xs text-redup">Butuh bantuan? <a href={linkWa('Assalamualaikum, saya butuh bantuan soal lisensi Pejuang Umrah Mandiri.')} target="_blank" rel="noreferrer" className="underline">Chat tim Pejuang Umrah</a></p>
      ) : <div className="mb-6" />}
    </div>
  )
}
