import { Link, useParams, useSearchParams } from 'react-router-dom'
import { IBADAH, JENIS_TEMPAT, KATEGORI_IBADAH, KOTA, TEMPAT, TIPS, REKOM_NOTE, kontenSekarang, useKonten } from '../data/konten'
import { Kotak, KepalaKategori, gayaAkhir, URUTAN_WARNA } from '../components/Kotak'
import { formatMenit, infoMedia, mapsUrl } from '../lib/konten'
import { useDipelajari } from '../lib/dipelajari'
import { PageHeader, Tabs } from '../components/ui'
import { Galeri, Pemutar, Thumb } from '../components/Media'
import { ProdukList } from '../components/Produk'
import { CatatanList } from './Catatan'
import { adalahTim } from '../lib/tim'

type Tab = 'ibadah' | 'destinasi' | 'tips' | 'catatan'
const TAB_OPTIONS: { value: Tab; label: string }[] = [
  { value: 'ibadah', label: 'Ibadah' },
  { value: 'destinasi', label: 'Destinasi' },
  { value: 'tips', label: 'Tips' },
  { value: 'catatan', label: 'Catatanku' },
]
const card = 'rounded-2xl bg-white border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]'

export default function Panduan() {
  useKonten()
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: Tab = raw === 'destinasi' || raw === 'tips' || raw === 'catatan' ? raw : 'ibadah'
  const kat = params.get('kat') ?? ''
  // buka/tutup kategori: pakai riwayat, supaya tombol kembali HP menutup kategori
  const buka = (k: string) => setParams({ ...(tab === 'ibadah' ? {} : { tab }), kat: k })
  const tutup = () => setParams(tab === 'ibadah' ? {} : { tab }, { replace: true })
  return (
    <div className="pb-6">
      <PageHeader title="Panduan" subtitle="Ibadah, tempat, tips, dan catatanmu sendiri. Tulisannya tetap bisa dibaca tanpa internet." />
      <Tabs value={tab} onChange={(v) => setParams(v === 'ibadah' ? {} : { tab: v }, { replace: true })} options={TAB_OPTIONS} />
      {tab === 'ibadah' && <IbadahList kat={kat} buka={buka} tutup={tutup} />}
      {tab === 'destinasi' && <Destinasi kat={kat} buka={buka} tutup={tutup} />}
      {tab === 'tips' && <TipsList />}
      {tab === 'catatan' && <CatatanList kat={kat} buka={buka} tutup={tutup} />}
      {tab === 'ibadah' && <div className="px-5"><TimTambah jenis="ibadah" label="materi ibadah" /></div>}
      {tab === 'destinasi' && <div className="px-5"><TimTambah jenis="tempat" label="destinasi" /></div>}
      {tab === 'tips' && <div className="px-5"><TimTambah jenis="tips" label="tips" /></div>}
    </div>
  )
}
type Buka = { kat: string; buka: (k: string) => void; tutup: () => void }

function Centang() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

function IbadahList({ kat, buka, tutup }: Buka) {
  const { sudah } = useDipelajari()
  const kategori = KATEGORI_IBADAH.filter((k) => IBADAH.some((x) => x.kategori === k))
  if (kat && kategori.includes(kat)) {
    const items = IBADAH.filter((x) => x.kategori === kat)
    const n = items.filter((x) => sudah(x.id)).length
    return (
      <div className="px-5">
        <KepalaKategori judul={kat} sub={`${n} dari ${items.length} materi sudah dipelajari`} kembali={tutup} />
        <ol className="space-y-2">
          {items.map((s, i) => {
            const ok = sudah(s.id)
            const video = s.media.find((m) => infoMedia(m))
            return (
              <li key={s.id}>
                <Link to={`/ibadah/${s.id}`} className={`flex items-center gap-3 p-3 ${card}`}>
                  {video && <Thumb media={video} className="h-[68px] w-[110px]" />}
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${ok ? 'bg-nabawi text-white' : 'bg-nabawi-muda text-nabawi'}`} aria-label={ok ? 'Sudah dipelajari' : undefined}>
                    {ok ? <Centang /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{s.judul}</span>
                    <span className="block text-sm text-redup">
                      {video && infoMedia(video)!.mulai > 0 ? `Mulai dari menit ${formatMenit(infoMedia(video)!.mulai)}` : s.ringkas}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    )
  }
  const total = IBADAH.length
  const selesai = IBADAH.filter((x) => sudah(x.id)).length
  return (
    <div className="px-5">
      <Link to="/ibadah/hitung" className="flex items-center gap-4 rounded-2xl bg-nabawi p-4 text-white">
        <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden>
          <circle cx="26" cy="26" r="21" fill="none" stroke="#FFB423" strokeWidth="5" strokeDasharray="15.6 3.25" transform="rotate(-90 26 26)" />
        </svg>
        <div>
          <p className="font-bold">Penghitung tawaf & sa'i</p>
          <p className="text-sm text-white/75">Ketuk layar setiap selesai satu putaran.</p>
        </div>
      </Link>

      <div className={`mt-3 p-4 ${card}`}>
        <div className="flex items-baseline justify-between">
          <p className="font-semibold">Progres belajar</p>
          <p className="text-sm font-semibold text-nabawi tabular-nums">{selesai} dari {total} materi</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-batu">
          <div className="h-full rounded-full bg-nabawi transition-[width]" style={{ width: `${total ? (selesai / total) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {kategori.map((k, i) => {
          const items = IBADAH.filter((x) => x.kategori === k)
          const n = items.filter((x) => sudah(x.id)).length
          return (
            <Kotak key={k} onClick={() => buka(k)} judul={k} {...gayaAkhir(k, i, kontenSekarang().gaya?.[`ibadah:${k}`])} sub={`${items.length} materi${n ? `, ${n} selesai` : ''}`}>
              <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/80" aria-hidden>
                <span className="block h-full rounded-full bg-nabawi" style={{ width: `${(n / items.length) * 100}%` }} />
              </span>
            </Kotak>
          )
        })}
      </div>
    </div>
  )
}

function Baris({ to, judul, ringkas, media }: { to: string; judul: string; ringkas: string; media?: { url: string; mulai?: string } }) {
  return (
    <Link to={to} className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{judul}</span>
        <span className="block text-sm text-redup">{ringkas}</span>
      </span>
      {media && <Thumb media={media} className="h-[68px] w-[68px]" time={false} />}
    </Link>
  )
}

function Destinasi({ kat, buka, tutup }: Buka) {
  const kategori = JENIS_TEMPAT.filter((k) => TEMPAT.some((t) => t.kategori === k))
  if (kat && kategori.includes(kat)) {
    const items = TEMPAT.filter((t) => t.kategori === kat)
    return (
      <div className="px-5">
        <KepalaKategori judul={kat} sub={`${items.length} tempat`} kembali={tutup} />
        {KOTA.map((kota) => {
          const xs = items.filter((t) => t.kota === kota)
          if (!xs.length) return null
          return (
            <section key={kota} className="mt-4 first:mt-0">
              <h3 className="mb-2 text-sm font-bold text-redup">{kota}</h3>
              <ul className={`divide-y divide-batu ${card}`}>
                {xs.map((t) => (
                  <li key={t.id}>
                    <Baris to={`/ibadah/tempat/${t.id}`} judul={t.nama} ringkas={t.ringkas} media={t.media.find((m) => infoMedia(m))} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        <p className="mt-4 text-xs text-redup">{REKOM_NOTE}</p>
      </div>
    )
  }
  return (
    <div className="px-5">
      <div className="grid grid-cols-2 gap-3">
        {kategori.map((k, i) => {
          const items = TEMPAT.filter((t) => t.kategori === k)
          const kota = KOTA.filter((c) => items.some((t) => t.kota === c))
          return <Kotak key={k} onClick={() => buka(k)} judul={k} {...gayaAkhir(k, i, kontenSekarang().gaya?.[`tempat:${k}`])} sub={`${items.length} tempat · ${kota.join(' & ')}`} />
        })}
      </div>
      <p className="mt-4 text-xs text-redup">{REKOM_NOTE}</p>
    </div>
  )
}

function TipsList() {
  return (
    <div className="px-5">
      <div className="grid grid-cols-2 gap-3">
        {TIPS.map((t, i) => (
          <Kotak key={t.id} to={`/ibadah/tips/${t.id}`} judul={t.judul} ikon="lampu" warna={URUTAN_WARNA[i % URUTAN_WARNA.length]} />
        ))}
      </div>
      <p className="mt-4 text-xs text-redup">{REKOM_NOTE}</p>
    </div>
  )
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className={`space-y-2 p-4 ${card}`}>
      {items.map((p) => (
        <li key={p} className="flex gap-3 text-[0.97rem]">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emas" aria-hidden />
          {p}
        </li>
      ))}
    </ul>
  )
}

const Paragraf = ({ items }: { items: string[] }) => (
  <>
    {items.map((p) => (
      <p key={p} className="max-w-[65ch] text-[1.02rem] leading-relaxed">{p}</p>
    ))}
  </>
)

function Berikutnya({ to, judul }: { to: string; judul: string }) {
  return (
    <Link to={to} className="block rounded-2xl bg-nabawi-muda p-4">
      <span className="block text-sm text-redup">Berikutnya</span>
      <span className="block font-semibold text-nabawi">{judul}</span>
    </Link>
  )
}

export function TempatDetail() {
  useKonten()
  const { id } = useParams()
  const t = TEMPAT.find((x) => x.id === id)
  if (!t) return <PageHeader title="Tempat tidak ditemukan" back="/ibadah?tab=destinasi" />
  return (
    <article>
      <PageHeader title={t.nama} subtitle={`${t.kategori} · ${t.kota}`} back={`/ibadah?tab=destinasi&kat=${encodeURIComponent(t.kategori)}`} />
      <TimUbah jenis="tempat" id={t.id} />
      <div className="space-y-4 px-5">
        <Galeri media={t.media} />
        <Paragraf items={t.isi} />
        <a href={mapsUrl(t)} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-xl border border-garis bg-white py-3 font-semibold text-nabawi">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          Buka di Google Maps
        </a>
        {t.tips.length > 0 && (
          <>
            <h2 className="pt-2 text-lg font-bold tracking-tight">Tips</h2>
            <Points items={t.tips} />
          </>
        )}
        <ProdukList items={t.produk} />
        <p className="text-xs text-redup">{REKOM_NOTE}</p>
      </div>
    </article>
  )
}

export function TipDetail() {
  useKonten()
  const { id } = useParams()
  const idx = TIPS.findIndex((x) => x.id === id)
  const t = TIPS[idx]
  if (!t) return <PageHeader title="Tips tidak ditemukan" back="/ibadah?tab=tips" />
  const next = TIPS[idx + 1]
  return (
    <article>
      <PageHeader title={t.judul} subtitle={t.ringkas} back="/ibadah?tab=tips" />
      <TimUbah jenis="tips" id={t.id} />
      <div className="space-y-4 px-5">
        <Galeri media={t.media} />
        <Paragraf items={t.isi} />
        {t.poin.length > 0 && <Points items={t.poin} />}
        <ProdukList items={t.produk} />
        <p className="text-xs text-redup">{REKOM_NOTE}</p>
        {next && <Berikutnya to={`/ibadah/tips/${next.id}`} judul={next.judul} />}
      </div>
    </article>
  )
}

export function IbadahDetail() {
  useKonten()
  const { id } = useParams()
  const { sudah, toggle } = useDipelajari()
  const s = IBADAH.find((g) => g.id === id)
  if (!s) return <PageHeader title="Materi tidak ditemukan" back="/ibadah" />
  const sekategori = IBADAH.filter((g) => g.kategori === s.kategori)
  const nomor = sekategori.indexOf(s) + 1
  const next = sekategori[nomor] ?? IBADAH[IBADAH.indexOf(s) + 1]
  const [utama, ...lain] = s.media.filter((m) => infoMedia(m))
  const info = utama ? infoMedia(utama) : null
  const ok = sudah(s.id)

  return (
    <article>
      <PageHeader title={s.judul} subtitle={s.ringkas} back={`/ibadah?kat=${encodeURIComponent(s.kategori)}`} />
      <TimUbah jenis="ibadah" id={s.id} />
      <div className="space-y-4 px-5">
        {utama && <Pemutar media={utama} />}
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-full bg-nabawi-muda px-3 py-1 text-nabawi">{s.kategori} · {nomor}</span>
          {info && info.mulai > 0 && <span className="rounded-full bg-batu px-3 py-1 tabular-nums text-redup">Mulai {formatMenit(info.mulai)}</span>}
        </div>
        <Paragraf items={s.isi} />
        {s.poin.length > 0 && <Points items={s.poin} />}
        {s.doa.map((d) => (
          <figure key={d.arab + d.latin} className="rounded-2xl border border-garis bg-white p-5">
            {d.arab && <p className="arab text-right text-[1.6rem] text-tinta" lang="ar">{d.arab}</p>}
            {d.latin && <p className="mt-3 text-[0.95rem] font-medium italic">{d.latin}</p>}
            <figcaption className="mt-2 text-sm leading-relaxed text-redup">
              {d.arti}
              {d.sumber && <span className="mt-1 block font-semibold text-nabawi">{d.sumber}</span>}
            </figcaption>
          </figure>
        ))}
        {lain.length > 0 && (
          <>
            <h2 className="pt-2 text-lg font-bold tracking-tight">Video dan foto lain</h2>
            <Galeri media={lain} />
          </>
        )}
        {utama && (
          <p className="rounded-xl bg-batu px-3 py-2.5 text-sm text-redup">Video membantu, tapi baca juga penjelasannya supaya pemahamanmu lebih matang.</p>
        )}
        <ProdukList items={s.produk} />
        <button
          onClick={() => toggle(s.id)}
          aria-pressed={ok}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3 font-semibold ${ok ? 'border-nabawi bg-nabawi text-white' : 'border-garis bg-white text-nabawi'}`}
        >
          <Centang />
          {ok ? 'Sudah dipelajari' : 'Tandai sudah dipelajari'}
        </button>
        {next && <Berikutnya to={`/ibadah/${next.id}`} judul={next.judul} />}
      </div>
    </article>
  )
}

/** Untuk HP tim: tombol langsung ke editor Kelola konten. */
function TimUbah({ jenis, id }: { jenis: 'ibadah' | 'tempat' | 'tips'; id: string }) {
  if (!adalahTim()) return null
  return (
    <div className="mx-5 mb-4 flex items-center justify-between gap-3 rounded-xl border border-dashed border-langit px-3.5 py-2.5 text-sm">
      <span className="text-redup">Untuk tim</span>
      <Link to={`/kelola?jenis=${jenis}&ubah=${encodeURIComponent(id)}`} className="font-semibold text-nabawi">Ubah, tambah media, atau hapus</Link>
    </div>
  )
}
function TimTambah({ jenis, label }: { jenis: 'ibadah' | 'tempat' | 'tips'; label: string }) {
  if (!adalahTim()) return null
  return (
    <Link to={`/kelola?jenis=${jenis}&baru=1`} className="mt-4 block rounded-2xl border border-dashed border-langit px-4 py-3.5 text-center text-sm font-semibold text-nabawi">
      + Tambah {label} (tim)
    </Link>
  )
}
