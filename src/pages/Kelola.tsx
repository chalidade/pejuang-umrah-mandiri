// Halaman Kelola konten: tim mengisi Ibadah, Destinasi, dan Tips lewat formulir.
// Konten disimpan di server (Cloudflare D1), bukan di GitHub.
// - Anggota tim (tanpa kunci): tiap perubahan dikirim sebagai usulan ke server.
// - Admin (kunci admin, sama dengan Admin lisensi): ubah langsung, unggah foto, terima usulan, lalu Terbitkan. Langsung tayang.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Field, PageHeader, Tabs, inputClass } from '../components/ui'
import Sheet from '../components/Sheet'
import { Thumb } from '../components/Media'
import {
  cekKonten, daftarJenis, daftarKota, infoMedia, lengkapiDaftar, namaItem, namaToko, rapikan, terapkanUsulan, LABEL_JENIS, PESAN_MEDIA, PESAN_PRODUK,
  type Doa, type IbadahData, type Jenis, type Konten, type Media, type Produk, type TempatData, type TipData, type Usulan,
} from '../lib/konten'
import { DEFAULT_CHECKLIST } from '../data/checklist'
import kontenBawaan from '../data/konten.json'
import { kontenSekarang, simpanKonten } from '../data/konten'
import { IkonBentuk, KUNCI_BENTUK, KUNCI_NADA, NADA, gayaAkhir, type Gaya } from '../components/Kotak'
import { tandaiTim } from '../lib/tim'

const API = (import.meta.env.VITE_LISENSI_API ?? '').replace(/\/+$/, '')
const K_KUNCI = 'pum-admin-lisensi' // kunci admin yang sama dengan halaman Admin lisensi
const K_DRAF = 'pum-kelola-draf-v3'
const K_NAMA = 'pum-kelola-nama'

const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* mode privat */ } },
  del: (k: string) => { try { localStorage.removeItem(k) } catch { /* mode privat */ } },
}

async function api<T>(path: string, init?: RequestInit & { kunci?: string }): Promise<T> {
  if (!API) throw new Error('Alamat server belum diatur di aplikasi ini.')
  let res: Response
  try {
    res = await fetch(`${API}${path}`, { ...init, cache: 'no-store', headers: { ...(init?.kunci ? { Authorization: `Bearer ${init.kunci}` } : {}), ...(init?.headers ?? {}) } })
  } catch { throw new Error('Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.') }
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.error ?? `Server menolak permintaan (kode ${res.status}).`)
  return j as T
}
const kirimJson = (method: string, body: unknown, kunci?: string) => ({ method, kunci, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })

/** Kecilkan foto di perangkat (maks 1600 px, JPEG), lalu simpan ke server. */
async function unggahFoto(kunci: string, file: File, nama: string): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Pilih file foto (JPG, PNG, atau WEBP).')
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Foto gagal diproses.'))), 'image/jpeg', 0.84))
  const j = await api<{ url: string }>(`/admin/foto?nama=${encodeURIComponent(nama)}`, { method: 'POST', kunci, body: blob, headers: { 'Content-Type': 'image/jpeg' } })
  return j.url
}

type Draf = { konten: Konten; asli: string; versi: number }
const beda = (d: Draf) => JSON.stringify(rapikan(d.konten)) !== JSON.stringify(rapikan(JSON.parse(d.asli)))

export default function Kelola() {
  useEffect(() => tandaiTim(), [])
  const [kunci, setKunci] = useState(() => store.get(K_KUNCI) ?? '')
  const [draf, setDraf] = useState<Draf | null>(() => { try { return JSON.parse(store.get(K_DRAF) ?? 'null') } catch { return null } })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [adminMasuk, setAdminMasuk] = useState(false)

  useEffect(() => { if (draf) store.set(K_DRAF, JSON.stringify(draf)); else store.del(K_DRAF) }, [draf])

  const muat = async () => {
    setBusy(true); setError(''); setNotice('')
    try {
      const j = await api<{ data: Konten | null; versi: number }>('/konten')
      const k = lengkapiDaftar(j.data ?? (kontenBawaan as Konten))
      setDraf({ konten: k, asli: JSON.stringify(k), versi: j.versi })
      return true
    } catch (e) { setError((e as Error).message); return false } finally { setBusy(false) }
  }
  const masuk = async (k: string) => {
    setBusy(true); setError('')
    try { await api('/admin/cek', { kunci: k }) } catch (e) { setError((e as Error).message); setBusy(false); return }
    setBusy(false)
    store.set(K_KUNCI, k); setKunci(k)
    if (!(draf && beda(draf))) await muat()
  }

  // ambil konten terbaru saat halaman dibuka, kecuali ada perubahan yang belum terbit
  useEffect(() => { if (kunci && !(draf && beda(draf))) muat() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!kunci && adminMasuk) return <Masuk onMasuk={masuk} onBatal={() => { setAdminMasuk(false); setError('') }} busy={busy} error={error} />
  if (!kunci) return <ModeUsulan onAdmin={() => setAdminMasuk(true)} />

  const keluar = () => { store.del(K_KUNCI); store.del(K_DRAF); setKunci(''); setDraf(null); setError(''); setNotice('') }

  return (
    <div>
      <PageHeader title="Kelola konten" subtitle="Mode admin: perubahan langsung tayang setelah Terbitkan." back="/pengaturan"
        action={<button onClick={keluar} className="mt-1 shrink-0 rounded-full border border-garis px-3 py-1.5 text-sm font-semibold text-redup">Keluar</button>} />
      {error && <p role="alert" className="mx-5 mb-4 rounded-xl border border-bata/30 bg-bata/5 px-3 py-2.5 text-sm text-bata">{error}</p>}
      {notice && <p role="status" className="mx-5 mb-4 rounded-xl border border-nabawi/20 bg-nabawi-muda px-3 py-2.5 text-sm text-nabawi">{notice}</p>}
      {!draf ? (
        <div className="px-5">
          <Button className="w-full" onClick={() => muat()} disabled={busy}>{busy ? 'Mengambil konten…' : 'Muat ulang'}</Button>
        </div>
      ) : (
        <Editor draf={draf} setDraf={setDraf} kunci={kunci} busy={busy} setBusy={setBusy} setError={setError} setNotice={setNotice} muat={() => muat()} />
      )}
    </div>
  )
}

function Masuk({ onMasuk, onBatal, busy, error }: { onMasuk: (t: string) => void; onBatal: () => void; busy: boolean; error: string }) {
  const [t, setT] = useState('')
  return (
    <div>
      <PageHeader title="Masuk sebagai admin" subtitle="Admin bisa menerbitkan langsung, mengunggah foto, dan menerima usulan." back="/pengaturan" />
      <div className="space-y-4 px-5">
        <p className="text-[0.97rem] leading-relaxed">Pakai <b>kunci admin</b> yang sama dengan halaman Admin lisensi. Perubahan langsung muncul di aplikasi semua orang setelah menekan <b>Terbitkan</b>. Anggota tim lain cukup memakai <button onClick={onBatal} className="font-semibold text-nabawi underline">Kirim usulan</button>, tanpa kunci.</p>
        <Field label="Kunci admin">
          <input className={inputClass} type="password" value={t} onChange={(e) => setT(e.target.value.trim())} autoComplete="off" spellCheck={false} />
        </Field>
        {error && <p role="alert" className="rounded-xl border border-bata/30 bg-bata/5 px-3 py-2.5 text-sm text-bata">{error}</p>}
        <Button className="w-full" disabled={!t || busy} onClick={() => onMasuk(t)}>{busy ? 'Memeriksa kunci…' : 'Masuk'}</Button>
        <p className="text-xs text-redup">Kunci hanya disimpan di perangkat ini. Jangan bagikan ke orang lain.</p>
      </div>
    </div>
  )
}


// ── Daftar + formulir, dipakai mode admin dan mode usulan ─────────────────
type DataJenis = { ibadah: IbadahData; tempat: TempatData; tips: TipData; perlengkapan: Produk }
type Item = IbadahData | TempatData | TipData | Produk
const mediaDari = (t: Item) => ('media' in t ? t.media : [])
type EditTarget = { jenis: Jenis; i: number | null } | null
type Unggah = ((file: File, nama: string) => Promise<string>) | undefined

function Daftar({ konten: k, labelSimpan, unggah, onSimpan, onHapus, onKategori }: {
  konten: Konten; labelSimpan: string; unggah?: Unggah
  onSimpan: <J extends Jenis>(jenis: J, i: number | null, data: DataJenis[J]) => void
  onHapus: (jenis: Jenis, i: number) => void
  onKategori?: (j: 'ibadah' | 'tempat') => void
}) {
  // Dari tombol tim di Panduan: /kelola?jenis=tempat&ubah=<id> atau &baru=1
  const [awal] = useState(() => {
    const q = new URLSearchParams(window.location.hash.split('?')[1] ?? window.location.search)
    const j = q.get('jenis') as Jenis | null
    if (!j || !(['ibadah', 'tempat', 'tips', 'perlengkapan'] as string[]).includes(j)) return null
    const id = q.get('ubah')
    const i = id ? ((k[j] ?? []) as { id?: string }[]).findIndex((x) => x.id === id) : -1
    return { jenis: j, edit: q.get('baru') ? { jenis: j, i: null } : i >= 0 ? { jenis: j, i } : null }
  })
  const [tab, setTab] = useState<Jenis>(awal?.jenis ?? 'ibadah')
  const [edit, setEdit] = useState<EditTarget>(awal?.edit ?? null)
  const items = (k[tab] ?? []) as Item[]
  const sub = (t: Item) => ('url' in t ? [namaToko(t.url) ?? 'Link belum benar', t.harga, t.checklist && `checklist: ${t.checklist}`].filter(Boolean).join(' · ')
    : 'kota' in t ? `${t.kategori} · ${t.kota}` : 'doa' in t ? t.kategori : t.ringkas)
  const nProduk = (t: Item) => ('produk' in t && t.produk?.length ? ` · ${t.produk.length} produk` : '')
  const tambahLabel = { ibadah: 'materi', tempat: 'tempat', tips: 'tips', perlengkapan: 'produk' }[tab]
  const hapus = edit && edit.i != null ? () => { onHapus(edit.jenis, edit.i!); setEdit(null) } : undefined
  return (
    <>
      <Tabs value={tab} onChange={setTab} options={[
        { value: 'ibadah', label: `Ibadah (${k.ibadah.length})` },
        { value: 'tempat', label: `Destinasi (${k.tempat.length})` },
        { value: 'tips', label: `Tips (${k.tips.length})` },
        { value: 'perlengkapan', label: `Produk (${(k.perlengkapan ?? []).length})` },
      ]} />
      {tab === 'perlengkapan' && (
        <p className="mx-5 mb-3 text-sm text-redup">Produk perlengkapan tampil di bagian Belanja perlengkapan pada checklist Persiapan. Tautkan ke barang checklist supaya muncul tombol Beli di sebelahnya.</p>
      )}
      <div className="px-5">
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => setEdit({ jenis: tab, i: null })}>+ Tambah {tambahLabel}</Button>
          {tab === 'ibadah' && onKategori && <Button variant="ghost" onClick={() => onKategori('ibadah')}>Kategori</Button>}
          {tab === 'tempat' && onKategori && <Button variant="ghost" onClick={() => onKategori('tempat')}>Kota & jenis</Button>}
        </div>
        <ul className="mt-4 divide-y divide-batu rounded-2xl border border-garis bg-white">
          {items.map((t, i) => (
            <li key={i}>
              <button onClick={() => setEdit({ jenis: tab, i })} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{namaItem(t) || 'Tanpa judul'}</span>
                  <span className="block text-sm text-redup">{sub(t)}{mediaDari(t).length ? ` · ${mediaDari(t).length} media` : ''}{nProduk(t)}</span>
                </span>
                {mediaDari(t)[0] && <Thumb media={mediaDari(t)[0]} className="h-12 w-12" time={false} />}
                <span className="text-sm font-semibold text-nabawi">Ubah</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {edit?.jenis === 'ibadah' && (
        <IbadahSheet awal={edit.i == null ? null : k.ibadah[edit.i]} kategori={k.kategoriIbadah} labelSimpan={labelSimpan} unggah={unggah}
          onClose={() => setEdit(null)} onSimpan={(d) => { onSimpan('ibadah', edit.i, d); setEdit(null) }} onHapus={hapus} />
      )}
      {edit?.jenis === 'tempat' && (
        <TempatSheet awal={edit.i == null ? null : k.tempat[edit.i]} kota={[...daftarKota(k)]} jenis={[...daftarJenis(k)]} labelSimpan={labelSimpan} unggah={unggah}
          onClose={() => setEdit(null)} onSimpan={(d) => { onSimpan('tempat', edit.i, d); setEdit(null) }} onHapus={hapus} />
      )}
      {edit?.jenis === 'tips' && (
        <TipSheet awal={edit.i == null ? null : k.tips[edit.i]} labelSimpan={labelSimpan} unggah={unggah}
          onClose={() => setEdit(null)} onSimpan={(d) => { onSimpan('tips', edit.i, d); setEdit(null) }} onHapus={hapus} />
      )}
      {edit?.jenis === 'perlengkapan' && (
        <PerlengkapanSheet awal={edit.i == null ? null : (k.perlengkapan ?? [])[edit.i]} labelSimpan={labelSimpan}
          onClose={() => setEdit(null)} onSimpan={(d) => { onSimpan('perlengkapan', edit.i, d); setEdit(null) }} onHapus={hapus} />
      )}
    </>
  )
}

/** Ganti nama kategori: gaya (ikon & warna) ikut pindah. */
function pindahGaya(k: Konten, jenis: 'ibadah' | 'tempat', lama?: string, baru?: string) {
  if (!lama || !k.gaya?.[`${jenis}:${lama}`]) return k.gaya
  const { [`${jenis}:${lama}`]: g, ...lain } = k.gaya
  return baru ? { ...lain, [`${jenis}:${baru}`]: g } : lain
}
const aturGaya = (k: Konten, kunci: string, g: Gaya) => ({ ...k, gaya: { ...(k.gaya ?? {}), [kunci]: g } })

type UsulanMasuk = { id: number; dari: string | null; dibuat: number; usulan: Usulan }
const AKSI_LABEL = { tambah: 'Tambah', ubah: 'Ubah', hapus: 'Hapus' } as const
const judulUsulan = (u: Usulan) => `${AKSI_LABEL[u.aksi]} ${LABEL_JENIS[u.jenis].toLowerCase()} "${u.data ? namaItem(u.data) : u.sasaran ?? ''}"`

function Editor({ draf, setDraf, kunci, busy, setBusy, setError, setNotice, muat }: {
  draf: Draf; setDraf: (d: Draf | null) => void; kunci: string; busy: boolean
  setBusy: (b: boolean) => void; setError: (s: string) => void; setNotice: (s: string) => void; muat: () => void
}) {
  const [masalah, setMasalah] = useState<string[]>([])
  const [daftarBuka, setDaftarBuka] = useState<'ibadah' | 'tempat' | null>(null)
  const [usulan, setUsulan] = useState<UsulanMasuk[]>([])
  const [diterima, setDiterima] = useState<number[]>([])
  const k = draf.konten
  const berubah = useMemo(() => beda(draf), [draf])
  const ubah = (konten: Konten) => { setDraf({ ...draf, konten }); setNotice('') }

  useEffect(() => {
    api<{ usulan: UsulanMasuk[] }>('/admin/usulan', { kunci }).then((j) => setUsulan(j.usulan)).catch(() => {})
  }, [kunci])

  const tandai = async (id: number, status: 'diterima' | 'ditolak') => {
    await api('/admin/usulan/tandai', kirimJson('POST', { id, status }, kunci)).catch(() => {})
    setUsulan((xs) => xs.filter((x) => x.id !== id))
  }
  const terima = (u: UsulanMasuk) => {
    try {
      ubah(terapkanUsulan(k, u.usulan))
      setDiterima((xs) => [...xs, u.id])
      setUsulan((xs) => xs.filter((x) => x.id !== u.id))
      setError('')
    } catch (e) { setError(`Usulan "${judulUsulan(u.usulan)}" belum bisa diterapkan: ${(e as Error).message}`) }
  }

  const terbitkan = async () => {
    const bersih = rapikan(k)
    const m = cekKonten(bersih)
    setMasalah(m)
    if (m.length) return
    setBusy(true); setError('')
    try {
      const j = await api<{ versi: number }>('/admin/konten', kirimJson('PUT', { data: bersih, versiDasar: draf.versi }, kunci))
      setDraf({ konten: bersih, asli: JSON.stringify(bersih), versi: j.versi })
      simpanKonten(bersih, j.versi)
      for (const id of diterima) await tandai(id, 'diterima')
      setDiterima([])
      setNotice('Terbit! Perubahan sudah tayang. HP lain mendapatkannya saat membuka aplikasi berikutnya.')
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="pb-28">
      {usulan.length > 0 && (
        <section className="mx-5 mb-4 rounded-2xl border border-emas/50 bg-emas-muda p-4">
          <p className="font-bold">Usulan masuk ({usulan.length})</p>
          <p className="mt-0.5 text-sm text-redup">Terima untuk memasukkannya ke draf, lalu Terbitkan. Tolak untuk membuangnya.</p>
          <ul className="mt-3 space-y-2">
            {usulan.map((u) => (
              <li key={u.id} className="rounded-xl bg-white p-3">
                <p className="font-semibold leading-snug">{judulUsulan(u.usulan)}</p>
                <p className="text-xs text-redup">{u.dari ? `Dari ${u.dari}, ` : ''}{new Date(u.dibuat).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button variant="ghost" onClick={() => tandai(u.id, 'ditolak')}>Tolak</Button>
                  <Button onClick={() => terima(u)}>Terima</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Daftar konten={k} labelSimpan="Simpan" unggah={(file, nama) => unggahFoto(kunci, file, nama)} onKategori={setDaftarBuka}
        onSimpan={(jenis, i, data) => {
          const xs = [...(k[jenis] ?? [])] as unknown[]
          if (i == null) xs.push(data); else xs[i] = data
          let baru = { ...k, [jenis]: xs } as Konten
          if (jenis === 'ibadah' && !baru.kategoriIbadah.includes((data as IbadahData).kategori)) baru = { ...baru, kategoriIbadah: [...baru.kategoriIbadah, (data as IbadahData).kategori] }
          ubah(lengkapiDaftar(baru))
        }}
        onHapus={(jenis, i) => ubah({ ...k, [jenis]: ((k[jenis] ?? []) as unknown[]).filter((_, j) => j !== i) } as Konten)} />
      <div className="px-5">
        <button onClick={muat} disabled={busy || berubah} className="mt-4 text-sm font-semibold text-redup disabled:opacity-40">Muat ulang versi terbaru</button>
        {masalah.length > 0 && (
          <div role="alert" className="mt-4 rounded-xl border border-bata/30 bg-bata/5 px-3 py-2.5 text-sm text-bata">
            <p className="font-semibold">Belum bisa diterbitkan:</p>
            <ul className="mt-1 list-disc pl-5">{masalah.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
      </div>
      {daftarBuka === 'ibadah' && (
        <Sheet title="Kategori ibadah" onClose={() => setDaftarBuka(null)}>
          <div className="pb-6">
            <DaftarNama judul="Urutan di sini menjadi urutan kotak di tab Ibadah. Ketuk kotak kecil untuk mengganti ikon dan warnanya." items={k.kategoriIbadah} contoh="Doa-doa"
              pakai={(n) => k.ibadah.filter((x) => x.kategori === n).length}
              gaya={(n) => k.gaya?.[`ibadah:${n}`]} onGaya={(n, g) => ubah(aturGaya(k, `ibadah:${n}`, g))}
              onUbah={(items, lama, baru) => ubah({ ...k, kategoriIbadah: items, gaya: pindahGaya(k, 'ibadah', lama, baru), ibadah: lama ? k.ibadah.map((x) => (x.kategori === lama ? { ...x, kategori: baru! } : x)) : k.ibadah })} />
          </div>
        </Sheet>
      )}
      {daftarBuka === 'tempat' && (
        <Sheet title="Kota & jenis destinasi" onClose={() => setDaftarBuka(null)}>
          <div className="space-y-6 pb-6">
            <section>
              <h3 className="mb-1 font-bold">Jenis</h3>
              <DaftarNama judul="Tiap jenis jadi satu kotak di tab Destinasi. Ketuk kotak kecil untuk mengganti ikon dan warnanya." items={[...daftarJenis(k)]} contoh="Wisata alam"
                pakai={(n) => k.tempat.filter((x) => x.kategori === n).length}
                gaya={(n) => k.gaya?.[`tempat:${n}`]} onGaya={(n, g) => ubah(aturGaya(k, `tempat:${n}`, g))}
                onUbah={(items, lama, baru) => ubah({ ...k, jenisTempat: items, gaya: pindahGaya(k, 'tempat', lama, baru), tempat: lama ? k.tempat.map((x) => (x.kategori === lama ? { ...x, kategori: baru! } : x)) : k.tempat })} />
            </section>
            <section>
              <h3 className="mb-1 font-bold">Kota</h3>
              <DaftarNama judul="Di dalam tiap jenis, tempat dikelompokkan per kota sesuai urutan ini." items={[...daftarKota(k)]} contoh="Thaif"
                pakai={(n) => k.tempat.filter((x) => x.kota === n).length}
                onUbah={(items, lama, baru) => ubah({ ...k, kotaTempat: items, tempat: lama ? k.tempat.map((x) => (x.kota === lama ? { ...x, kota: baru! } : x)) : k.tempat })} />
            </section>
          </div>
        </Sheet>
      )}
      {berubah && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-garis bg-white px-5 pt-3">
          <p className="mb-2 text-sm font-semibold">Ada perubahan yang belum terbit.</p>
          <div className="mb-3 grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="ghost" onClick={() => { setDraf({ ...draf, konten: JSON.parse(draf.asli) }); setDiterima([]) }} disabled={busy}>Batalkan</Button>
            <Button onClick={terbitkan} disabled={busy}>{busy ? 'Menerbitkan…' : 'Terbitkan'}</Button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Daftar nama (kategori/kota/jenis): ganti nama, urutkan, hapus yang tidak dipakai, tambah. */
function DaftarNama({ judul, items, contoh, pakai, onUbah, gaya, onGaya }: {
  judul: string; items: string[]; contoh: string; pakai: (nama: string) => number
  onUbah: (items: string[], namaLama?: string, namaBaru?: string) => void
  gaya?: (nama: string) => Gaya | undefined; onGaya?: (nama: string, g: Gaya) => void
}) {
  const [baru, setBaru] = useState('')
  const [pilihGaya, setPilihGaya] = useState<number | null>(null)
  const ganti = (i: number, nama: string) => onUbah(items.map((x, j) => (j === i ? nama : x)), items[i], nama)
  const geser = (i: number, d: number) => {
    const xs = [...items]; const j = i + d
    if (j < 0 || j >= xs.length) return
    ;[xs[i], xs[j]] = [xs[j], xs[i]]; onUbah(xs)
  }
  const ada = items.some((x) => x.trim().toLowerCase() === baru.trim().toLowerCase())
  return (
    <div className="space-y-3">
      <p className="text-sm text-redup">{judul}</p>
      {items.map((nama, i) => {
        const g = gaya ? gayaAkhir(nama, i, gaya(nama)) : null
        return (
        <div key={i}>
        <div className="flex items-center gap-2">
          {g && (
            <button type="button" onClick={() => setPilihGaya(pilihGaya === i ? null : i)} aria-label={`Ganti ikon dan warna ${nama}`} aria-expanded={pilihGaya === i}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${pilihGaya === i ? 'ring-2 ring-nabawi' : ''}`} style={{ background: NADA[g.warna].bg }}>
              <IkonBentuk ikon={g.ikon} warna={g.warna} />
            </button>
          )}
          <input className={inputClass} value={nama} onChange={(e) => ganti(i, e.target.value)} aria-label={`Nama ${i + 1}`} />
          <button onClick={() => geser(i, -1)} disabled={i === 0} className="rounded-lg border border-garis px-2.5 py-2 disabled:opacity-30" aria-label="Naikkan">↑</button>
          <button onClick={() => geser(i, 1)} disabled={i === items.length - 1} className="rounded-lg border border-garis px-2.5 py-2 disabled:opacity-30" aria-label="Turunkan">↓</button>
          <button onClick={() => onUbah(items.filter((_, j) => j !== i))} disabled={pakai(nama) > 0}
            title={pakai(nama) > 0 ? 'Masih dipakai' : 'Hapus'} className="rounded-lg border border-bata/30 px-2.5 py-2 text-bata disabled:opacity-30" aria-label={`Hapus ${nama}`}>×</button>
        </div>
        {g && pilihGaya === i && onGaya && (
          <div className="mt-2 space-y-3 rounded-xl border border-garis bg-white p-3">
            <p className="text-sm font-semibold">Ikon</p>
            <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Pilih ikon">
              {KUNCI_BENTUK.map((b) => (
                <button key={b} type="button" role="radio" aria-checked={g.ikon === b} aria-label={b} onClick={() => onGaya(nama, { ...gaya!(nama), ikon: b })}
                  className={`grid aspect-square place-items-center rounded-lg ${g.ikon === b ? 'ring-2 ring-nabawi' : ''}`} style={{ background: NADA[g.warna].bg }}>
                  <IkonBentuk ikon={b} warna={g.warna} size={20} />
                </button>
              ))}
            </div>
            <p className="text-sm font-semibold">Warna</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pilih warna">
              {KUNCI_NADA.map((w) => (
                <button key={w} type="button" role="radio" aria-checked={g.warna === w} aria-label={`Warna ${w}`} onClick={() => onGaya(nama, { ...gaya!(nama), warna: w, ikon: gaya!(nama)?.ikon ?? g.ikon })}
                  className={`h-8 w-8 rounded-full ${g.warna === w ? 'ring-2 ring-tinta ring-offset-2' : ''}`} style={{ background: NADA[w].fg }} />
              ))}
            </div>
            <div className="flex justify-between text-sm font-semibold">
              <button type="button" onClick={() => onGaya(nama, {})} className="text-redup">Kembali otomatis</button>
              <button type="button" onClick={() => setPilihGaya(null)} className="text-nabawi">Selesai</button>
            </div>
          </div>
        )}
        </div>
        )
      })}
      <p className="text-xs text-redup">Yang masih dipakai tidak bisa dihapus.</p>
      <div className="flex gap-2">
        <input className={inputClass} value={baru} onChange={(e) => setBaru(e.target.value)} placeholder={`Tambah baru, misal: ${contoh}`} />
        <Button disabled={!baru.trim() || ada} onClick={() => { onUbah([...items, baru.trim()]); setBaru('') }}>Tambah</Button>
      </div>
    </div>
  )
}

// ── Formulir ──────────────────────────────────────────────────────────────
const paragraf = (s: string) => s.split(/\n\s*\n/).map((x) => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean)
const baris = (s: string) => s.split('\n').map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)

function Pilihan<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}
          className={`rounded-full border px-4 py-2 text-sm font-semibold ${value === o ? 'border-nabawi bg-nabawi text-white' : 'border-garis bg-white text-tinta'}`}>{o}</button>
      ))}
    </div>
  )
}

/** Pilih dari daftar, atau tulis nama baru (ikut masuk daftar saat disimpan). */
function PilihAtauBaru({ value, options, onChange, contoh }: { value: string; options: string[]; onChange: (v: string) => void; contoh: string }) {
  const [baru, setBaru] = useState(!!value && !options.includes(value))
  return (
    <div className="space-y-2">
      <Pilihan value={baru ? '' : value} options={options} onChange={(v) => { setBaru(false); onChange(v) }} />
      {baru ? (
        <input className={inputClass} autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder={`Nama baru, misal: ${contoh}`} />
      ) : (
        <button type="button" onClick={() => { setBaru(true); onChange('') }} className="text-sm font-semibold text-nabawi">+ Tambah baru</button>
      )}
    </div>
  )
}

function HapusButton({ onHapus, label }: { onHapus: () => void; label: string }) {
  const [yakin, setYakin] = useState(false)
  return yakin ? (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="ghost" onClick={() => setYakin(false)}>Batal</Button>
      <Button variant="danger" onClick={onHapus}>Ya, lanjut</Button>
    </div>
  ) : (
    <Button variant="danger" className="w-full" onClick={() => setYakin(true)}>{label}</Button>
  )
}

const NAMA_MEDIA = { foto: 'Foto', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' } as const

/** Daftar foto/video. Item pertama jadi media utama. */
function MediaEditor({ value, onChange, unggah, nama }: { value: Media[]; onChange: (m: Media[]) => void; unggah?: Unggah; nama: string }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const set = (i: number, p: Partial<Media>) => onChange(value.map((m, j) => (j === i ? { ...m, ...p } : m)))
  const utamakan = (i: number) => onChange([value[i], ...value.filter((_, j) => j !== i)])
  const pilih = async (f: File | undefined) => {
    if (!f || !unggah) return
    setBusy(true); setErr('')
    try { const url = await unggah(f, nama || 'foto'); onChange([...value, { url }]) } catch (e) { setErr((e as Error).message) } finally { setBusy(false); if (file.current) file.current.value = '' }
  }
  return (
    <div className="space-y-3">
      {value.map((m, i) => {
        const info = m.url.trim() ? infoMedia(m) : null
        return (
          <div key={i} className="rounded-xl border border-garis p-3">
            <div className="flex items-start gap-3">
              {info ? <Thumb media={m} className="h-14 w-20" time={false} /> : <span className="grid h-14 w-20 shrink-0 place-items-center rounded-xl bg-batu text-xs text-redup">{i + 1}</span>}
              <div className="min-w-0 flex-1 space-y-2">
                <input className={inputClass} inputMode="url" value={m.url} onChange={(e) => set(i, { url: e.target.value })} placeholder="Tempel link YouTube, TikTok, Instagram, atau foto" aria-label={`Link media ${i + 1}`} />
                {m.url.trim() && !info && <p className="text-xs text-bata">{PESAN_MEDIA}</p>}
                {info && <p className="text-xs font-semibold text-nabawi">✓ {NAMA_MEDIA[info.jenis]}{m.url.startsWith('/media/') ? ' (unggahan, tampil setelah terbit)' : ''}</p>}
                {info?.jenis === 'youtube' && (
                  <input className={inputClass} value={m.mulai ?? ''} onChange={(e) => set(i, { mulai: e.target.value })} placeholder="Mulai dari menit, misal 01:06 (boleh kosong)" aria-label="Menit mulai" />
                )}
                <input className={inputClass} value={m.keterangan ?? ''} onChange={(e) => set(i, { keterangan: e.target.value })} placeholder="Keterangan singkat (boleh kosong)" aria-label="Keterangan" />
              </div>
            </div>
            <div className="mt-2 flex gap-4 text-sm font-semibold">
              {i > 0 && <button type="button" onClick={() => utamakan(i)} className="text-nabawi">Jadikan utama</button>}
              {i === 0 && value.length > 1 && <span className="text-redup">Media utama</span>}
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="ml-auto text-bata">Hapus</button>
            </div>
          </div>
        )
      })}
      <div className="flex gap-2">
        <Button type="button" variant="ghost" className="flex-1" onClick={() => onChange([...value, { url: '' }])}>+ Link video/foto</Button>
        {unggah && (
          <>
            <Button type="button" variant="ghost" className="flex-1" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Mengunggah…' : 'Unggah foto'}</Button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pilih(e.target.files?.[0])} />
          </>
        )}
      </div>
      {err && <p role="alert" className="text-sm text-bata">{err}</p>}
    </div>
  )
}

function DoaEditor({ value, onChange }: { value: Doa[]; onChange: (d: Doa[]) => void }) {
  const set = (i: number, p: Partial<Doa>) => onChange(value.map((d, j) => (j === i ? { ...d, ...p } : d)))
  return (
    <div className="space-y-3">
      {value.map((d, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-garis p-3">
          <textarea rows={2} dir="rtl" lang="ar" className={`${inputClass} arab text-right text-xl`} value={d.arab} onChange={(e) => set(i, { arab: e.target.value })} placeholder="Teks Arab" aria-label="Teks Arab" />
          <input className={inputClass} value={d.latin} onChange={(e) => set(i, { latin: e.target.value })} placeholder="Bacaan latin" aria-label="Bacaan latin" />
          <textarea rows={2} className={inputClass} value={d.arti} onChange={(e) => set(i, { arti: e.target.value })} placeholder="Arti" aria-label="Arti" />
          <input className={inputClass} value={d.sumber} onChange={(e) => set(i, { sumber: e.target.value })} placeholder="Sumber, misal HR. Bukhari (boleh kosong)" aria-label="Sumber" />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-sm font-semibold text-bata">Hapus doa ini</button>
        </div>
      ))}
      <Button type="button" variant="ghost" className="w-full" onClick={() => onChange([...value, { arab: '', latin: '', arti: '', sumber: '' }])}>+ Tambah doa</Button>
    </div>
  )
}

const produkOk = (xs: Produk[]) => xs.every((p) => (!p.nama.trim() && !p.url.trim()) || (p.nama.trim() && namaToko(p.url)))

/** Daftar produk rekomendasi (link afiliasi) di satu materi. */
function ProdukEditor({ value, onChange }: { value: Produk[]; onChange: (p: Produk[]) => void }) {
  const set = (i: number, p: Partial<Produk>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)))
  return (
    <div className="space-y-3">
      {value.map((p, i) => <ProdukIsian key={i} p={p} set={(x) => set(i, x)} onHapus={() => onChange(value.filter((_, j) => j !== i))} />)}
      <Button type="button" variant="ghost" className="w-full" onClick={() => onChange([...value, { nama: '', url: '' }])}>+ Tambah produk</Button>
    </div>
  )
}

function ProdukIsian({ p, set, onHapus }: { p: Produk; set: (x: Partial<Produk>) => void; onHapus?: () => void }) {
  const toko = p.url.trim() ? namaToko(p.url) : null
  return (
    <div className="space-y-2 rounded-xl border border-garis p-3">
      <input className={inputClass} value={p.nama} onChange={(e) => set({ nama: e.target.value })} placeholder="Nama produk, misal: Kain ihram handuk 2 helai" aria-label="Nama produk" />
      <input className={inputClass} inputMode="url" value={p.url} onChange={(e) => set({ url: e.target.value })} placeholder="Link afiliasi, misal https://s.shopee.co.id/…" aria-label="Link afiliasi" />
      {p.url.trim() && !toko && <p className="text-xs text-bata">{PESAN_PRODUK}</p>}
      {toko && <p className="text-xs font-semibold text-nabawi">✓ {toko}</p>}
      <input className={inputClass} value={p.harga ?? ''} onChange={(e) => set({ harga: e.target.value })} placeholder="Kisaran harga, misal Rp85 rb (boleh kosong)" aria-label="Harga" />
      <input className={inputClass} value={p.catatan ?? ''} onChange={(e) => set({ catatan: e.target.value })} placeholder="Kenapa direkomendasikan (boleh kosong)" aria-label="Catatan" />
      {onHapus && <button type="button" onClick={onHapus} className="text-sm font-semibold text-bata">Hapus produk ini</button>}
    </div>
  )
}

const BARANG_CHECKLIST = Object.values(DEFAULT_CHECKLIST).flat()

function PerlengkapanSheet({ awal, labelSimpan, onClose, onSimpan, onHapus }: { awal: Produk | null; labelSimpan: string; onClose: () => void; onSimpan: (p: Produk) => void; onHapus?: () => void }) {
  const [d, setD] = useState<Produk>({ nama: awal?.nama ?? '', url: awal?.url ?? '', harga: awal?.harga ?? '', catatan: awal?.catatan ?? '', checklist: awal?.checklist ?? '' })
  const set = (p: Partial<Produk>) => setD({ ...d, ...p })
  const siap = !!(d.nama.trim() && namaToko(d.url))
  return (
    <SheetForm judul={awal ? 'Ubah produk' : 'Tambah produk'} labelSimpan={labelSimpan} siap={siap} labelHapus="produk ini" onClose={onClose} onHapus={onHapus}
      kurang="Isi nama produk dan link yang diawali https://."
      onSimpan={() => onSimpan({ nama: d.nama.trim(), url: d.url.trim(), harga: d.harga?.trim(), catatan: d.catatan?.trim(), checklist: d.checklist?.trim() })}>
      <ProdukIsian p={d} set={set} />
      <Field label="Tombol Beli di checklist (boleh kosong)" hint="Pilih barang checklist yang mendapat tombol Beli ke produk ini.">
        <select className={inputClass} value={d.checklist ?? ''} onChange={(e) => set({ checklist: e.target.value })}>
          <option value="">Tidak ditautkan</option>
          {Object.entries(DEFAULT_CHECKLIST).map(([g, xs]) => (
            <optgroup key={g} label={g}>{xs.map((x) => <option key={x} value={x}>{x}</option>)}</optgroup>
          ))}
          {d.checklist && !BARANG_CHECKLIST.includes(d.checklist) && <option value={d.checklist}>{d.checklist}</option>}
        </select>
      </Field>
    </SheetForm>
  )
}

function SheetForm({ judul, labelSimpan, siap, kurang, onSimpan, onHapus, labelHapus, onClose, children }: {
  judul: string; labelSimpan: string; siap: boolean; kurang: string; onSimpan: () => void; onHapus?: () => void; labelHapus: string; onClose: () => void; children: ReactNode
}) {
  const usulan = labelSimpan !== 'Simpan'
  return (
    <Sheet title={judul} onClose={onClose}>
      <div className="space-y-4 pb-5">
        {children}
        <Button className="w-full" disabled={!siap} onClick={onSimpan}>{labelSimpan}</Button>
        {!siap && <p className="-mt-2 text-xs text-redup">{kurang}</p>}
        {onHapus && <HapusButton onHapus={onHapus} label={usulan ? `Usulkan hapus ${labelHapus}` : `Hapus ${labelHapus}`} />}
        {!usulan && <p className="text-xs text-redup">Belum langsung tayang. Tekan Terbitkan di bawah daftar setelah selesai.</p>}
      </div>
    </Sheet>
  )
}

const mediaOk = (ms: Media[]) => ms.every((m) => !m.url.trim() || infoMedia(m))
const adaMedia = (ms: Media[]) => ms.some((m) => m.url.trim())

function IbadahSheet({ awal, kategori, labelSimpan, unggah, onClose, onSimpan, onHapus }: {
  awal: IbadahData | null; kategori: string[]; labelSimpan: string; unggah?: Unggah; onClose: () => void; onSimpan: (d: IbadahData) => void; onHapus?: () => void
}) {
  const [d, setD] = useState({
    judul: awal?.judul ?? '', kategori: awal?.kategori ?? kategori[0] ?? '', ringkas: awal?.ringkas ?? '',
    isi: (awal?.isi ?? []).join('\n\n'), poin: (awal?.poin ?? []).join('\n'), doa: awal?.doa ?? [], media: awal?.media ?? [], produk: awal?.produk ?? [],
  })
  const [katBaru, setKatBaru] = useState(false)
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p })
  const siap = !!(d.judul.trim() && d.kategori.trim() && d.ringkas.trim() && (d.isi.trim() || d.poin.trim() || adaMedia(d.media)) && mediaOk(d.media) && produkOk(d.produk))
  return (
    <SheetForm judul={awal ? 'Ubah materi ibadah' : 'Tambah materi ibadah'} labelSimpan={labelSimpan} siap={siap} labelHapus="materi ini" onClose={onClose} onHapus={onHapus}
      kurang="Isi judul, kategori, ringkasan, dan penjelasan, poin, atau video. Pastikan semua link dikenali."
      onSimpan={() => onSimpan({ judul: d.judul.trim(), kategori: d.kategori.trim(), ringkas: d.ringkas.trim(), isi: paragraf(d.isi), poin: baris(d.poin), doa: d.doa, media: d.media, produk: d.produk })}>
      <Field label="Judul"><input className={inputClass} value={d.judul} onChange={(e) => set({ judul: e.target.value })} placeholder="Contoh: Miqat" /></Field>
      <Field label="Kategori">
        <div className="space-y-2">
          <Pilihan value={katBaru ? '' : d.kategori} options={kategori} onChange={(v) => { setKatBaru(false); set({ kategori: v }) }} />
          {katBaru ? (
            <input className={inputClass} autoFocus value={d.kategori} onChange={(e) => set({ kategori: e.target.value })} placeholder="Nama kategori baru" />
          ) : (
            <button type="button" onClick={() => { setKatBaru(true); set({ kategori: '' }) }} className="text-sm font-semibold text-nabawi">+ Kategori baru</button>
          )}
        </div>
      </Field>
      <Field label="Ringkasan" hint="Satu kalimat pendek. Muncul di bawah judul."><input className={inputClass} value={d.ringkas} onChange={(e) => set({ ringkas: e.target.value })} /></Field>
      <Field label="Video dan foto" hint="Media pertama tampil paling atas. Untuk video YouTube panjang, isi menit mulai supaya langsung ke bagian materi ini.">
        <MediaEditor value={d.media} onChange={(media) => set({ media })} unggah={unggah} nama={d.judul} />
      </Field>
      <Field label="Penjelasan" hint="Tekan Enter dua kali untuk paragraf baru."><textarea rows={6} className={inputClass} value={d.isi} onChange={(e) => set({ isi: e.target.value })} /></Field>
      <Field label="Poin penting (boleh kosong)" hint="Satu poin per baris."><textarea rows={4} className={inputClass} value={d.poin} onChange={(e) => set({ poin: e.target.value })} /></Field>
      <Field label="Doa dan bacaan (boleh kosong)"><DoaEditor value={d.doa} onChange={(doa) => set({ doa })} /></Field>
      <Field label="Rekomendasi produk (boleh kosong)" hint="Tempel link afiliasi Shopee, Tokopedia, dll. Tampil di bawah materi."><ProdukEditor value={d.produk} onChange={(produk) => set({ produk })} /></Field>
    </SheetForm>
  )
}

function TempatSheet({ awal, kota, jenis, labelSimpan, unggah, onClose, onSimpan, onHapus }: { awal: TempatData | null; kota: string[]; jenis: string[]; labelSimpan: string; unggah?: Unggah; onClose: () => void; onSimpan: (t: TempatData) => void; onHapus?: () => void }) {
  const [d, setD] = useState({
    nama: awal?.nama ?? '', kota: awal?.kota ?? kota[0] ?? '', kategori: awal?.kategori ?? jenis[0] ?? '', ringkas: awal?.ringkas ?? '',
    isi: (awal?.isi ?? []).join('\n\n'), tips: (awal?.tips ?? []).join('\n'), maps: awal?.maps ?? '', media: awal?.media ?? [], produk: awal?.produk ?? [],
  })
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p })
  const siap = !!(d.nama.trim() && d.kota.trim() && d.kategori.trim() && d.ringkas.trim() && d.isi.trim() && mediaOk(d.media) && produkOk(d.produk))
  return (
    <SheetForm judul={awal ? 'Ubah tempat' : 'Tambah tempat'} labelSimpan={labelSimpan} siap={siap} labelHapus="tempat ini" onClose={onClose} onHapus={onHapus}
      kurang="Isi nama, kota, jenis, ringkasan, dan penjelasan. Pastikan semua link dikenali."
      onSimpan={() => onSimpan({ nama: d.nama.trim(), kota: d.kota.trim(), kategori: d.kategori.trim(), ringkas: d.ringkas.trim(), isi: paragraf(d.isi), tips: baris(d.tips), maps: d.maps.trim(), media: d.media, produk: d.produk })}>
      <Field label="Nama tempat"><input className={inputClass} value={d.nama} onChange={(e) => set({ nama: e.target.value })} placeholder="Contoh: Masjid Quba" /></Field>
      <Field label="Kota"><PilihAtauBaru value={d.kota} options={kota} onChange={(kota) => set({ kota })} contoh="Thaif" /></Field>
      <Field label="Jenis"><PilihAtauBaru value={d.kategori} options={jenis} onChange={(kategori) => set({ kategori })} contoh="Wisata alam" /></Field>
      <Field label="Ringkasan" hint="Satu kalimat pendek. Muncul di daftar."><input className={inputClass} value={d.ringkas} onChange={(e) => set({ ringkas: e.target.value })} placeholder="Contoh: Masjid pertama yang dibangun Rasulullah." /></Field>
      <Field label="Foto dan video" hint="Media pertama jadi gambar di daftar dan tampil paling atas.">
        <MediaEditor value={d.media} onChange={(media) => set({ media })} unggah={unggah} nama={d.nama} />
      </Field>
      <Field label="Penjelasan" hint="Ceritakan tempatnya. Tekan Enter dua kali untuk paragraf baru."><textarea rows={6} className={inputClass} value={d.isi} onChange={(e) => set({ isi: e.target.value })} /></Field>
      <Field label="Tips (boleh kosong)" hint="Satu tips per baris."><textarea rows={4} className={inputClass} value={d.tips} onChange={(e) => set({ tips: e.target.value })} placeholder={'Contoh: Datang setelah Subuh\nBawa air minum'} /></Field>
      <Field label="Link Google Maps (boleh kosong)" hint="Kalau kosong, tombol Maps mencari otomatis dari nama tempat."><input className={inputClass} inputMode="url" value={d.maps} onChange={(e) => set({ maps: e.target.value })} placeholder="https://maps.app.goo.gl/…" /></Field>
      <Field label="Rekomendasi produk (boleh kosong)" hint="Misalnya link afiliasi hotel, tur, atau oleh-oleh."><ProdukEditor value={d.produk} onChange={(produk) => set({ produk })} /></Field>
    </SheetForm>
  )
}

function TipSheet({ awal, labelSimpan, unggah, onClose, onSimpan, onHapus }: { awal: TipData | null; labelSimpan: string; unggah?: Unggah; onClose: () => void; onSimpan: (t: TipData) => void; onHapus?: () => void }) {
  const [d, setD] = useState({ judul: awal?.judul ?? '', ringkas: awal?.ringkas ?? '', isi: (awal?.isi ?? []).join('\n\n'), poin: (awal?.poin ?? []).join('\n'), media: awal?.media ?? [], produk: awal?.produk ?? [] })
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p })
  const siap = !!(d.judul.trim() && d.ringkas.trim() && (d.isi.trim() || d.poin.trim() || adaMedia(d.media)) && mediaOk(d.media) && produkOk(d.produk))
  return (
    <SheetForm judul={awal ? 'Ubah tips' : 'Tambah tips'} labelSimpan={labelSimpan} siap={siap} labelHapus="tips ini" onClose={onClose} onHapus={onHapus}
      kurang="Isi judul, ringkasan, dan penjelasan, poin, atau video. Pastikan semua link dikenali."
      onSimpan={() => onSimpan({ judul: d.judul.trim(), ringkas: d.ringkas.trim(), isi: paragraf(d.isi), poin: baris(d.poin), media: d.media, produk: d.produk })}>
      <Field label="Judul"><input className={inputClass} value={d.judul} onChange={(e) => set({ judul: e.target.value })} placeholder="Contoh: Masuk Raudhah lewat Nusuk" /></Field>
      <Field label="Ringkasan" hint="Satu kalimat pendek. Muncul di daftar."><input className={inputClass} value={d.ringkas} onChange={(e) => set({ ringkas: e.target.value })} /></Field>
      <Field label="Video dan foto" hint="Cocok untuk hack dari TikTok, Instagram, atau YouTube.">
        <MediaEditor value={d.media} onChange={(media) => set({ media })} unggah={unggah} nama={d.judul} />
      </Field>
      <Field label="Penjelasan" hint="Tekan Enter dua kali untuk paragraf baru."><textarea rows={5} className={inputClass} value={d.isi} onChange={(e) => set({ isi: e.target.value })} /></Field>
      <Field label="Poin-poin" hint="Satu poin per baris."><textarea rows={5} className={inputClass} value={d.poin} onChange={(e) => set({ poin: e.target.value })} /></Field>
      <Field label="Rekomendasi produk (boleh kosong)" hint="Misalnya link afiliasi eSIM, tiket kereta, atau barang yang disebut di tips."><ProdukEditor value={d.produk} onChange={(produk) => set({ produk })} /></Field>
    </SheetForm>
  )
}

// ── Mode usulan: tanpa kunci. Tiap perubahan dikirim ke server, admin yang menerbitkan. ──
function ModeUsulan({ onAdmin }: { onAdmin: () => void }) {
  const konten = lengkapiDaftar(kontenSekarang())
  const [kirim, setKirim] = useState<Usulan | null>(null)
  const sasaran = (jenis: Jenis, i: number) => namaItem((konten[jenis] ?? [])[i])
  return (
    <div>
      <PageHeader title="Kelola konten" subtitle="Usulkan materi ibadah, tempat, dan tips untuk tab Panduan." back="/pengaturan" />
      <div className="mx-5 mb-4 rounded-2xl border border-nabawi/20 bg-nabawi-muda p-4 text-sm leading-relaxed">
        Tambah atau ubah konten di bawah, lalu kirim sebagai usulan. Tim admin memeriksanya dulu sebelum tayang di aplikasi. Tidak perlu akun apa pun.
      </div>
      <Daftar konten={konten} labelSimpan="Lanjut kirim usulan"
        onSimpan={(jenis, i, data) => setKirim({ aksi: i == null ? 'tambah' : 'ubah', jenis, sasaran: i == null ? null : sasaran(jenis, i), data } as Usulan)}
        onHapus={(jenis, i) => setKirim({ aksi: 'hapus', jenis, sasaran: sasaran(jenis, i), data: null } as Usulan)} />
      <div className="px-5 pt-6 pb-10">
        <button onClick={onAdmin} className="text-sm font-semibold text-redup underline">Admin? Masuk dengan kunci admin</button>
      </div>
      {kirim && <KirimSheet usulan={kirim} onClose={() => setKirim(null)} />}
    </div>
  )
}

function KirimSheet({ usulan, onClose }: { usulan: Usulan; onClose: () => void }) {
  const [dari, setDari] = useState(() => store.get(K_NAMA) ?? '')
  const [status, setStatus] = useState<'' | 'kirim' | 'ok'>('')
  const [err, setErr] = useState('')
  const kirim = async () => {
    store.set(K_NAMA, dari)
    setStatus('kirim'); setErr('')
    try { await api('/usulan', kirimJson('POST', { usulan, dari })); setStatus('ok') } catch (e) { setErr((e as Error).message); setStatus('') }
  }
  return (
    <Sheet title="Kirim usulan" onClose={onClose}>
      <div className="space-y-4 pb-6">
        <p className="rounded-xl bg-batu px-3 py-2.5 font-semibold">{judulUsulan(usulan)}</p>
        {status === 'ok' ? (
          <>
            <p className="rounded-xl border border-nabawi/20 bg-nabawi-muda px-3 py-2.5 text-sm text-nabawi">Terkirim. Terima kasih! Admin akan memeriksanya sebelum tayang di aplikasi.</p>
            <Button className="w-full" onClick={onClose}>Selesai</Button>
          </>
        ) : (
          <>
            <Field label="Namamu (boleh kosong)" hint="Supaya tim tahu siapa yang mengusulkan."><input className={inputClass} value={dari} onChange={(e) => setDari(e.target.value)} placeholder="Contoh: Rina" /></Field>
            {err && <p role="alert" className="rounded-xl border border-bata/30 bg-bata/5 px-3 py-2.5 text-sm text-bata">{err}</p>}
            <Button className="w-full" disabled={status === 'kirim'} onClick={kirim}>{status === 'kirim' ? 'Mengirim…' : 'Kirim usulan'}</Button>
          </>
        )}
      </div>
    </Sheet>
  )
}
