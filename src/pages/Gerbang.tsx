// Gerbang aplikasi (full premium): penjelasan aplikasi -> 5 layar fitur unggulan -> masukkan kunci lisensi / beli (satuan atau paket grup).
// Tampil selama HP ini belum punya lisensi aktif. Setelah aktif, lanjut ke perkenalan (nama, tanggal, dst).
import { useEffect, useState, type ReactNode } from 'react'
import { Arrow, Skyline } from './Onboarding'
import { TombolGoogle } from '../components/Akun'
import { AKUN_AKTIF } from '../lib/akun'
import { BELI_URL, aktivasi, kunciLisensi } from '../lib/lisensi'
import { Kotak, IkonBentuk, NADA, URUTAN_WARNA } from '../components/Kotak'
import { TIPS } from '../data/konten'

const HARGA_SATU = 79000 // per lisensi (2 HP) — samakan dengan HARGA_LISENSI di server
const HARGA_GRUP = 69000 // per lisensi untuk paket grup — samakan dengan HARGA_GRUP di server
const MIN_GRUP = 3
const rpK = (n: number) => `Rp ${n % 1000 ? (n / 1000).toLocaleString('id-ID') : n / 1000}K`
const rp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`
const HARGA: string = import.meta.env.VITE_LISENSI_HARGA || rpK(HARGA_SATU)
const JUMLAH_FITUR = 5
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
        <Titik i={i} n={JUMLAH_FITUR} />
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
  const AKHIR = JUMLAH_FITUR + 1
  const [s, setS] = useState(() => (new URLSearchParams(location.search).get('bayar') || localStorage.getItem(K_PESANAN) ? AKHIR : 0))
  const nav = { lanjut: () => { setS((x) => x + 1); window.scrollTo(0, 0) }, lewati: () => setS(AKHIR) }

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
    const pos: [string, number, string][] = [['Tiket pesawat PP', 11, '#3498DB'], ['Hotel Makkah & Madinah', 4.4, '#1ABC9C'], ['Visa & asuransi', 2.5, '#9B59B6'], ['Makan & transport', 2.2, '#E67E22'], ['Oleh-oleh', 2.4, '#E84393']]
    const total = pos.reduce((a, p) => a + p[1], 0)
    return (
      <Fitur {...nav} i={0} judul="Estimasi biaya yang masuk akal" isi="Isi tanggal dan jumlah orang, angka biayanya langsung terhitung. Bisa versi hemat atau nyaman."
        poin={['Pos biaya siap pakai, semua angka bisa kamu ganti', 'Lama perjalanan & jumlah orang otomatis dari tanggal', 'Langsung kelihatan target tabunganmu cukup atau kurang']}>
        <Kartu className="mb-3">
          <div className="flex items-baseline justify-between">
            <p className="text-xs text-redup">Per orang, 9 hari</p>
            <span className="rounded-full bg-nabawi px-2.5 py-0.5 text-[0.7rem] font-bold text-white">Hemat</span>
          </div>
          <p className="mt-0.5 text-[1.7rem] leading-tight font-extrabold text-nabawi">Rp 22,5 jt</p>
          <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {pos.map(([n, v, w]) => <span key={n} style={{ width: `${(v / total) * 100}%`, background: w }} />)}
          </div>
          <ul className="mt-2.5 space-y-1 text-[0.8rem]">
            {pos.slice(0, 3).map(([n, v, w]) => (
              <li key={n} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: w }} /><span className="flex-1">{n}</span><b className="tabular-nums">{v.toLocaleString('id-ID')} jt</b></li>
            ))}
          </ul>
        </Kartu>
        <Kartu className="flex items-start gap-2 text-[0.82rem]">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-bata text-[0.7rem] font-extrabold text-white">!</span>
          <span><b>Target tabungan kurang Rp 2,5 jt</b> dari estimasi. Ketuk untuk menyamakan.</span>
        </Kartu>
      </Fitur>
    )
  }

  if (s === 2) {
    return (
      <Fitur {...nav} i={1} judul="Pengeluaran tercatat, nggak ada yang bocor" isi="Catat jajan di Tanah Suci dalam riyal, dolar, atau rupiah. Semua otomatis dikonversi dan dibandingkan dengan estimasimu."
        poin={['Catat cepat per kategori dengan warna', 'Kurs SAR & USD bisa diatur sendiri', 'Tahu langsung masih di bawah atau sudah melebihi estimasi']}>
        <Kartu className="mb-3">
          <div className="flex items-baseline justify-between">
            <p className="text-xs text-redup">Pengeluaran hari ini</p>
            <p className="text-xs font-semibold text-redup">≈ Rp 421 rb</p>
          </div>
          <p className="text-[1.6rem] leading-tight font-extrabold">SAR 86</p>
          <ul className="mt-2 space-y-1.5 text-[0.82rem]">
            {[['Nasi bukhari', 'SAR 45', '#E74C3C'], ['Taksi ke Masjid Quba', 'SAR 30', '#3498DB'], ['Air zamzam', 'SAR 11', '#1ABC9C']].map(([n, v, w]) => (
              <li key={n} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: w }} /><span className="flex-1">{n}</span><b className="tabular-nums">{v}</b></li>
            ))}
          </ul>
        </Kartu>
        <Kartu>
          <div className="flex items-baseline justify-between text-[0.82rem]"><b>Pengeluaran vs estimasi</b><span className="text-redup tabular-nums">78%</span></div>
          <div className="mt-2 h-1.5 rounded-full bg-nabawi-muda"><div className="h-1.5 w-[78%] rounded-full bg-[#1F8A5B]" /></div>
          <p className="mt-1.5 flex items-center gap-1.5 text-[0.8rem] font-semibold text-[#1F8A5B]">
            <span className="grid h-4 w-4 place-items-center rounded-full bg-[#1F8A5B] text-[0.6rem] text-white">✓</span>Masih di bawah estimasi, sisa Rp 4,9 jt
          </p>
        </Kartu>
      </Fitur>
    )
  }

  if (s === 3) {
    return (
      <Fitur {...nav} i={2} judul="Satu lisensi, berdua selalu sama" isi="Satu lisensi untuk 2 HP: kamu dan partner. Setiap perubahan otomatis muncul di HP masing-masing. Berangkat ramai-ramai? Ada paket grup."
        poin={['1 lisensi dipakai di 2 HP, data sinkron otomatis', 'Lihat siapa mengubah apa di riwayat aktivitas', `Paket grup teman umroh: min. ${MIN_GRUP} lisensi, ${rpK(HARGA_GRUP)}/lisensi`]}>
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

  if (s === 4) {
    const tips = TIPS.slice(0, 4)
    return (
      <Fitur {...nav} i={3} judul="Tips & hack dari yang sudah berangkat" isi="Trik hemat dan anti-bingung yang biasanya cuma kamu dapat setelah tersesat dulu di sana."
        poin={['Transportasi: taksi, bus, kereta cepat Haramain', 'Hemat riyal, internet, dan belanja oleh-oleh', 'Terus bertambah, update gratis']}>
        <div className="grid grid-cols-2 gap-2.5">
          {tips.map((t, i) => (
            <div key={t.id} className="flex min-h-[6.5rem] flex-col rounded-[18px] p-3" style={{ background: NADA[URUTAN_WARNA[(i + 1) % URUTAN_WARNA.length]].bg }}>
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white/80"><IkonBentuk ikon="lampu" warna={URUTAN_WARNA[(i + 1) % URUTAN_WARNA.length]} size={18} /></span>
              <span className="mt-auto pt-2 text-[0.8rem] leading-snug font-bold">{t.judul}</span>
            </div>
          ))}
        </div>
      </Fitur>
    )
  }

  if (s === 5) {
    return (
      <Fitur {...nav} i={4} judul="Panduan lengkap, tetap jalan tanpa internet" isi="Dari niat ihram sampai tahallul, plus tempat ziarah, kuliner, dan belanja di Makkah & Madinah."
        poin={['Urutan umrah langkah demi langkah + video', 'Doa Arab, latin, dan artinya', 'Penghitung tawaf & sa\'i, plus catatan panduanmu sendiri']}>
        <div className="pointer-events-none mb-3 grid grid-cols-2 gap-2.5 [&>*]:min-h-[6.5rem] [&>*]:p-3">
          <Kotak judul="Urutan umrah" sub="6 materi" ikon="kabah" warna="ungu" />
          <Kotak judul="Ziarah" sub="Makkah & Madinah" ikon="masjid" />
        </div>
        <Kartu>
          <p className="text-xs font-semibold text-nabawi">Tawaf · doa di antara rukun Yamani dan Hajar Aswad</p>
          <p dir="rtl" className="mt-1.5 font-[Amiri] text-[1.3rem] leading-loose">رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً</p>
          <p className="text-[0.8rem] text-redup italic">Rabbanā ātinā fid-dunyā ḥasanah…</p>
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
  const [info, setInfo] = useState<{ status: string; kunci: string | null; kunciSemua?: string[] } | null>(null)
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
          // paket grup: tunggu pembeli menyimpan/membagikan semua kunci dulu, baru aktifkan
          if ((j.kunciSemua?.length ?? 0) > 1) return
          await aktifkanKunci(j.kunci)
          return
        }
      } catch { /* offline: coba lagi */ }
      if (hidup) t = setTimeout(cek, 4000)
    }
    let t = setTimeout(cek, 0)
    return () => { hidup = false; clearTimeout(t) }
  }, [pesanan.ref])
  const aktifkanKunci = async (k: string) => {
    setErr('')
    try { await aktivasi(k) } catch (e) { setErr((e as Error).message); return }
    localStorage.removeItem(K_PESANAN)
    history.replaceState(null, '', location.pathname)
  }
  const kedaluwarsa = info?.status === 'expired' || info?.status === 'failed'
  return (
    <section className="mt-5 rounded-2xl border border-nabawi/25 bg-nabawi-muda p-4">
      {info?.kunci ? (
        <>
          <p className="font-bold">Pembayaran diterima. Alhamdulillah!</p>
          {(info.kunciSemua?.length ?? 0) > 1 ? (
            <>
              <DaftarKunciGrup kunci={info.kunciSemua!} />
              {err && <p role="alert" className="mt-2 text-sm text-bata">{err}</p>}
              <button onClick={() => aktifkanKunci(info.kunci!)} className="mt-3 w-full rounded-xl bg-nabawi py-3 font-bold text-white">Sudah disimpan, aktifkan kunci 1 di HP ini</button>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm">Kunci lisensimu (simpan baik-baik, juga untuk HP partner):</p>
              <p className="mt-2 rounded-xl bg-white px-3 py-2.5 text-center font-mono text-lg font-bold tracking-wider select-all">{info.kunci}</p>
              <p className="mt-2 text-sm text-redup">{err || 'Mengaktifkan di HP ini…'}</p>
            </>
          )}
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
          <p className="mt-1 text-sm text-redup">Selesaikan pembayaran di halaman BorderPay. Begitu lunas, kunci lisensi muncul di sini dan langsung aktif.</p>
          {err && <p role="alert" className="mt-2 text-sm text-bata">{err}</p>}
          {pesanan.pay_url && <a href={pesanan.pay_url} className="mt-3 block w-full rounded-xl bg-nabawi py-3 text-center font-bold text-white">Buka halaman pembayaran</a>}
          <button onClick={batal} className="mt-2 w-full py-2 text-sm font-semibold text-redup">Batalkan</button>
        </>
      )}
    </section>
  )
}

/** Kunci paket grup: satu per orang/pasangan, bisa disalin atau dibagikan lewat WhatsApp. */
function DaftarKunciGrup({ kunci }: { kunci: string[] }) {
  const [tersalin, setTersalin] = useState(false)
  const teks = `Kunci lisensi Pejuang Umrah Mandiri (paket grup). Satu kunci untuk satu orang/pasangan (2 HP):\n${kunci.map((k, i) => `${i + 1}. ${k}`).join('\n')}\n\nBuka pejuangumrah.my.id lalu masukkan kuncimu.`
  return (
    <>
      <p className="mt-1 text-sm">{kunci.length} kunci lisensi grup. Simpan dulu semuanya. Kunci nomor 1 untuk HP ini, bagikan sisanya ke teman satu grup (tiap kunci untuk 2 HP):</p>
      <ol className="mt-2 space-y-1.5">
        {kunci.map((k, i) => (
          <li key={k} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2"><span className="w-5 text-sm font-bold text-redup">{i + 1}</span><span className="font-mono font-bold tracking-wider select-all">{k}</span></li>
        ))}
      </ol>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => { void navigator.clipboard?.writeText(teks).then(() => setTersalin(true)) }} className="rounded-xl border border-nabawi/30 bg-white py-2.5 text-sm font-bold text-nabawi">{tersalin ? 'Tersalin' : 'Salin semua'}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(teks)}`} target="_blank" rel="noreferrer" className="rounded-xl bg-[#1F8A5B] py-2.5 text-center text-sm font-bold text-white">Kirim lewat WA</a>
      </div>
    </>
  )
}

/** Isi nama & WhatsApp (dan jumlah lisensi untuk grup), lalu diarahkan ke halaman bayar BorderPay (QRIS, VA, e-wallet). */
function FormBeli({ onTutup, jumlah = 1, terang = true }: { onTutup: () => void; jumlah?: number; terang?: boolean }) {
  const [nama, setNama] = useState('')
  const [wa, setWa] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const bayar = async () => {
    setBusy(true); setErr('')
    try {
      const r = await fetch(`${API}/beli`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama, wa, jumlah }) })
      const j = await r.json().catch(() => ({}))
      if (r.status === 503 && LINK_BELI) { location.href = LINK_BELI; return }
      if (!r.ok) throw new Error(j.error ?? 'Tagihan belum bisa dibuat. Coba lagi.')
      localStorage.setItem(K_PESANAN, JSON.stringify(j))
      location.href = j.pay_url
    } catch (e) { setErr((e as Error).message === 'Failed to fetch' ? 'Tidak ada internet. Periksa koneksi lalu coba lagi.' : (e as Error).message); setBusy(false) }
  }
  const total = jumlah === 1 ? HARGA_SATU : jumlah * HARGA_GRUP
  const input = `mt-1 w-full rounded-xl px-3.5 py-3 text-tinta placeholder:text-redup/60 ${terang ? 'border-0 bg-white' : 'border border-garis bg-white'}`
  return (
    <div className={`relative mt-4 space-y-3 rounded-xl p-3.5 ${terang ? 'bg-white/12' : 'bg-batu'}`}>
      <label className="block text-sm font-semibold">Nama<input className={input} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap" autoComplete="name" /></label>
      <label className="block text-sm font-semibold">Nomor WhatsApp<input className={input} value={wa} onChange={(e) => setWa(e.target.value)} placeholder="0812 3456 7890" inputMode="tel" autoComplete="tel" /></label>
      <p className={`text-xs ${terang ? 'text-white/80' : 'text-redup'}`}>Untuk kirim ulang kunci kalau kamu butuh bantuan.</p>
      {err && <p role="alert" className="rounded-lg bg-white px-3 py-2 text-sm text-bata">{err}</p>}
      <button onClick={bayar} disabled={busy || !nama.trim() || wa.replace(/\D/g, '').length < 9} className={`w-full rounded-xl py-3.5 font-bold disabled:opacity-60 ${terang ? 'bg-white text-nabawi' : 'bg-nabawi text-white'}`}>{busy ? 'Membuat tagihan…' : `Bayar ${rp(total)}`}</button>
      <button onClick={onTutup} className={`w-full py-1 text-sm font-semibold ${terang ? 'text-white/85' : 'text-redup'}`}>Batal</button>
    </div>
  )
}

function Aktivasi({ kembali }: { kembali: () => void }) {
  const [pesanan, setPesanan] = useState<Pesanan | null>(bacaPesanan)
  const [beli, setBeli] = useState(false)
  const [grup, setGrup] = useState(false)
  const [kunci, setKunci] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [google, setGoogle] = useState(false)
  const aktifkan = async () => {
    setBusy(true); setErr('')
    try { await aktivasi(kunci) } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  const siap = kunci.replace(/[^a-z0-9]/gi, '').length >= 12
  if (grup) return <HalamanGrup kembali={() => { setGrup(false); window.scrollTo(0, 0) }} />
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
        {HARGA && <p className="relative mt-1 text-[2.1rem] leading-none font-extrabold">{HARGA}<span className="ml-1 text-base font-semibold text-white/80">/ lisensi</span></p>}
        <p className="relative mt-1.5 text-sm text-white/85">Sekali bayar, dipakai seumur hidup. 1 lisensi untuk 2 HP: kamu dan partner.</p>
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
      {API && (
        <button onClick={() => { setGrup(true); window.scrollTo(0, 0) }} className="mt-3 flex w-full items-center gap-3 rounded-[22px] border-2 border-emas bg-emas-muda p-4 text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emas text-tinta" aria-hidden>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5M15 14.5c2.8 0 5 1.6 5 4.5" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold leading-snug">Lisensi untuk grup teman umroh mandiri</span>
            <span className="block text-sm text-redup">Min. {MIN_GRUP} lisensi, cuma <b className="text-tinta">{rpK(HARGA_GRUP)}</b>/lisensi</span>
          </span>
          <svg className="shrink-0 text-redup" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
        </button>
      )}
      {WA ? (
        <p className="mt-4 mb-6 text-center text-xs text-redup">Butuh bantuan? <a href={linkWa('Assalamualaikum, saya butuh bantuan soal lisensi Pejuang Umrah Mandiri.')} target="_blank" rel="noreferrer" className="underline">Chat tim Pejuang Umrah</a></p>
      ) : <div className="mb-6" />}
    </div>
  )
}

/** Halaman paket grup: beberapa lisensi sekaligus dengan harga lebih murah. */
function HalamanGrup({ kembali }: { kembali: () => void }) {
  const [n, setN] = useState(MIN_GRUP)
  const [isi, setIsi] = useState(false)
  const hemat = n * (HARGA_SATU - HARGA_GRUP)
  return (
    <div className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col bg-marmer px-5">
      <button onClick={kembali} className="mt-5 flex items-center gap-1 self-start text-sm font-semibold text-nabawi">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
        Kembali
      </button>
      <h1 className="mt-4 text-[1.9rem] leading-tight font-extrabold tracking-tight">Lisensi untuk grup teman umroh mandiri</h1>
      <p className="mt-2 text-[0.98rem] leading-relaxed text-redup">Berangkat bareng teman, keluarga besar, atau komunitas? Beli sekaligus minimal {MIN_GRUP} lisensi, harganya turun jadi {rpK(HARGA_GRUP)} per lisensi.</p>

      <section className="mt-5 rounded-2xl border border-garis bg-white p-4">
        <ul className="space-y-2 text-[0.95rem]">
          {['Tiap lisensi untuk 1 orang atau pasangan (2 HP)', 'Semua kunci muncul setelah bayar, tinggal dibagikan lewat WhatsApp', 'Semua fitur lengkap, update gratis selamanya'].map((t) => (
            <li key={t} className="flex gap-2"><Centang />{t}</li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-2xl border border-garis bg-white p-4">
        <p className="text-sm font-semibold">Jumlah lisensi</p>
        <div className="mt-2 flex items-center gap-3">
          <button onClick={() => setN((x) => Math.max(MIN_GRUP, x - 1))} disabled={n <= MIN_GRUP} aria-label="Kurangi" className="grid h-11 w-11 place-items-center rounded-xl border border-garis text-xl font-bold disabled:opacity-30">−</button>
          <span className="min-w-[3ch] text-center text-[1.6rem] font-extrabold tabular-nums" aria-live="polite">{n}</span>
          <button onClick={() => setN((x) => Math.min(50, x + 1))} aria-label="Tambah" className="grid h-11 w-11 place-items-center rounded-xl border border-garis text-xl font-bold">+</button>
          <span className="ml-auto text-right text-sm text-redup">{n} × {rpK(HARGA_GRUP)}</span>
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-garis pt-3">
          <span className="font-semibold">Total</span>
          <span className="text-right"><span className="block text-[1.5rem] leading-none font-extrabold text-nabawi">{rp(n * HARGA_GRUP)}</span><span className="text-xs font-semibold text-[#1F8A5B]">Hemat {rp(hemat)} dibanding beli satuan</span></span>
        </div>
        {isi ? <FormBeli jumlah={n} terang={false} onTutup={() => setIsi(false)} /> : (
          <button onClick={() => setIsi(true)} className="mt-4 w-full rounded-xl bg-nabawi py-3.5 font-bold text-white">Beli {n} lisensi</button>
        )}
        <p className="mt-2 text-center text-xs text-redup">Bayar pakai QRIS, transfer bank (VA), atau e-wallet.</p>
      </section>
      <div className="mb-6" />
    </div>
  )
}
