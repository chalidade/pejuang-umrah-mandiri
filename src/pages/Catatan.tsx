// Catatanku: panduan pribadi pengguna (teks, foto & video dari HP, link video/foto, link Maps, kategori sendiri).
// Teks dan link ikut tersinkron (cadangan Google & Umroh bareng). Berkas foto/video dari HP hanya tersimpan di HP ini.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newUid, stamp, type CatatanPanduan, type MediaCatatan } from '../db'
import { infoMedia, PESAN_MEDIA } from '../lib/konten'
import { Pemutar, Thumb } from '../components/Media'
import { Button, Field, PageHeader, inputClass } from '../components/ui'
import Sheet from '../components/Sheet'
import { DaftarUrut, Pegang } from '../components/Urut'
import { Kotak, KotakTambah, KepalaKategori, ikonDari } from '../components/Kotak'

const card = 'rounded-2xl bg-white border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]'
const KATEGORI_AWAL = 'Umum'
const SARAN = ['Ibadah', 'Destinasi', 'Tips', 'Doa', 'Kuliner']
const MAKS_VIDEO = 100 * 1024 * 1024

const useCatatan = () => useLiveQuery(() => db.catatan.filter((c) => !c.deleted).toArray(), [])
const urut = (a: CatatanPanduan, b: CatatanPanduan) => (a.order ?? a.updatedAt) - (b.order ?? b.updatedAt)

/** Kategori = dari catatan dan kategori kosong; urut sesuai kemunculan pertama. */
function kategoriDari(xs: CatatanPanduan[]) {
  return Array.from(new Set([...xs].sort(urut).map((c) => c.kategori || KATEGORI_AWAL)))
}

// ── Berkas lokal ──────────────────────────────────────────────────────────
async function kecilkanFoto(f: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(f)
    const skala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * skala); c.height = Math.round(bmp.height * skala)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return await new Promise((ok) => c.toBlob((b) => ok(b ?? f), 'image/jpeg', 0.82))
  } catch { return f }
}

function useUrlBerkas(kunci?: string) {
  const b = useLiveQuery(() => (kunci ? db.berkas.get(kunci) : undefined), [kunci])
  const url = useMemo(() => (b ? URL.createObjectURL(b.blob) : ''), [b])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return { url, ada: !!b, muat: b === undefined && !!kunci }
}

/** Satu media besar: berkas lokal (foto/video) atau link. */
function MediaBesar({ m }: { m: MediaCatatan }) {
  const { url, ada } = useUrlBerkas(m.berkas)
  if (m.berkas) {
    if (!ada) return <div className="grid aspect-video place-items-center rounded-2xl bg-batu px-6 text-center text-sm text-redup">{m.tipe === 'video' ? 'Video' : 'Foto'} ini tersimpan di HP yang menambahkannya.</div>
    return m.tipe === 'video'
      ? <video src={url} controls playsInline className="aspect-video w-full rounded-2xl bg-black" />
      : <img src={url} alt="" className="w-full rounded-2xl object-cover" />
  }
  if (m.url && infoMedia({ url: m.url, mulai: m.mulai })) return <Pemutar media={{ url: m.url, mulai: m.mulai }} />
  return null
}

function MediaKecil({ m, className = 'h-14 w-14' }: { m?: MediaCatatan; className?: string }) {
  const { url, ada } = useUrlBerkas(m?.berkas)
  if (!m) return null
  if (m.berkas) {
    return (
      <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-batu ${className}`}>
        {ada && (m.tipe === 'video' ? <video src={url} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" /> : <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />)}
        {m.tipe === 'video' && <span className="relative grid h-6 w-6 place-items-center rounded-full bg-black/55 text-[0.6rem] text-white">▶</span>}
      </span>
    )
  }
  return m.url ? <Thumb media={{ url: m.url, mulai: m.mulai }} className={className} time={false} /> : null
}

// ── Daftar (tab Catatanku) ────────────────────────────────────────────────
export function CatatanList({ kat, buka, tutup }: { kat: string; buka: (k: string) => void; tutup: () => void }) {
  const semua = useCatatan()
  const [ubah, setUbah] = useState<CatatanPanduan | 'baru' | null>(null)
  const [kelola, setKelola] = useState(false)
  if (!semua) return null
  const catatan = semua.filter((c) => !c.kategoriSaja).sort(urut)
  const kategori = kategoriDari(semua)
  const dari = (k: string) => catatan.filter((c) => (c.kategori || KATEGORI_AWAL) === k)
  const lembar = (
    <>
      {ubah && <CatatanSheet awal={ubah === 'baru' ? null : ubah} kategori={kategori} onClose={() => setUbah(null)} />}
      {kelola && <KategoriSheet semua={semua} onClose={() => setKelola(false)} />}
    </>
  )

  if (kat && kategori.includes(kat)) {
    const isi = dari(kat)
    const urutkan = async (ids: string[]) => {
      const now = Date.now()
      const semuaId = [...catatan.filter((c) => (c.kategori || KATEGORI_AWAL) !== kat).map((c) => c.uid), ...ids]
      await db.transaction('rw', db.catatan, async () => {
        for (const [k, uid] of semuaId.entries()) {
          const c = catatan.find((x) => x.uid === uid)
          if (c && c.order !== (k + 1) * 1000) await db.catatan.update(c.id!, { order: (k + 1) * 1000, updatedAt: now })
        }
      })
    }
    return (
      <div className="px-5 pb-6">
        <KepalaKategori judul={kat} sub={`${isi.length} catatan`} kembali={tutup} />
        <Button className="mb-3 w-full" onClick={() => setUbah({ ...stamp(), judul: '', kategori: kat, isi: '', media: [] })}>+ Tambah catatan ke {kat}</Button>
        {isi.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-garis px-4 py-6 text-center text-sm text-redup">Belum ada catatan di kategori ini.</p>
        ) : (
          <DaftarUrut items={isi} idOf={(c) => c.uid} onUrut={urutkan}
            className="space-y-2" itemClass={`flex items-center gap-2 py-2 pr-3 pl-2 ${card}`}
            render={(c, p) => (
              <>
                <Pegang p={p} nama={c.judul} />
                <Link to={`/ibadah/catatan/${c.uid}`} className="flex min-w-0 flex-1 items-center gap-3 py-1">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{c.judul}</span>
                    {c.isi && <span className="line-clamp-2 block text-sm text-redup">{c.isi}</span>}
                    {c.media.length > 0 && <span className="mt-0.5 block text-xs text-nabawi">{c.media.length} media</span>}
                  </span>
                  <MediaKecil m={c.media[0]} />
                </Link>
              </>
            )}
          />
        )}
        {lembar}
      </div>
    )
  }

  return (
    <div className="px-5 pb-6">
      <div className={`p-4 ${card}`}>
        <p className="font-bold">Panduan versimu sendiri</p>
        <p className="mt-1 text-sm text-redup">Simpan catatan, foto, video, dan link yang kamu butuhkan di sana: rute ke hotel, doa favorit, tempat makan, apa saja.</p>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <Button onClick={() => setUbah('baru')}>+ Tambah catatan</Button>
          <Button variant="ghost" onClick={() => setKelola(true)}>Kategori</Button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {kategori.map((k, i) => {
          const n = dari(k).length
          return <Kotak key={k} onClick={() => buka(k)} judul={k} ikon={ikonDari(k, i)} sub={n ? `${n} catatan` : 'Belum ada catatan'} />
        })}
        <KotakTambah label="Kategori baru" onClick={() => setKelola(true)} />
      </div>
      {lembar}
    </div>
  )
}

// ── Detail ────────────────────────────────────────────────────────────────
export function CatatanDetail() {
  const { uid } = useParams()
  const nav = useNavigate()
  const c = useLiveQuery(() => db.catatan.where('uid').equals(uid ?? '').first(), [uid])
  const semua = useCatatan()
  const [ubah, setUbah] = useState(false)
  const [yakin, setYakin] = useState(false)
  if (c === undefined) return null
  if (!c || c.deleted) {
    return (
      <div className="px-5 pt-8">
        <p>Catatan ini sudah tidak ada.</p>
        <Link to="/ibadah?tab=catatan" className="mt-2 inline-block font-semibold text-nabawi">Kembali ke Catatanku</Link>
      </div>
    )
  }
  const maps = c.maps?.trim()
  return (
    <div className="pb-10">
      <PageHeader title={c.judul} back={`/ibadah?tab=catatan&kat=${encodeURIComponent(c.kategori || KATEGORI_AWAL)}`} />
      <div className="space-y-4 px-5">
        <span className="inline-block rounded-full bg-nabawi-muda px-3 py-1 text-xs font-bold text-nabawi">{c.kategori || KATEGORI_AWAL}</span>
        {c.media.map((m, i) => <MediaBesar key={(m.berkas ?? m.url ?? '') + i} m={m} />)}
        {c.isi.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="text-[0.98rem] leading-relaxed whitespace-pre-line">{p}</p>)}
        {maps && (
          <a href={maps} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-2xl border border-garis bg-white py-3.5 font-semibold text-nabawi">
            Buka di Maps
          </a>
        )}
        {yakin ? (
          <div className="rounded-2xl border border-bata/30 bg-white p-4">
            <p className="text-sm">Hapus catatan "{c.judul}"? Foto dan video dari HP di catatan ini ikut terhapus.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => setYakin(false)}>Batal</Button>
              <Button variant="danger" onClick={async () => {
                await db.catatan.update(c.id!, { deleted: true, updatedAt: Date.now() })
                const kunci = c.media.map((m) => m.berkas).filter((x): x is string => !!x)
                if (kunci.length) await db.berkas.bulkDelete(kunci)
                nav(`/ibadah?tab=catatan&kat=${encodeURIComponent(c.kategori || KATEGORI_AWAL)}`, { replace: true })
              }}>Ya, hapus</Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button variant="ghost" onClick={() => setUbah(true)}>Ubah</Button>
            <Button variant="danger" onClick={() => setYakin(true)}>Hapus</Button>
          </div>
        )}
      </div>
      {ubah && <CatatanSheet awal={c} kategori={kategoriDari(semua ?? [])} onClose={() => setUbah(false)} />}
    </div>
  )
}

// ── Form tambah/ubah ──────────────────────────────────────────────────────
function CatatanSheet({ awal, kategori, onClose }: { awal: CatatanPanduan | null; kategori: string[]; onClose: () => void }) {
  const [d, setD] = useState({ judul: awal?.judul ?? '', kategori: awal?.kategori ?? kategori[0] ?? KATEGORI_AWAL, isi: awal?.isi ?? '', maps: awal?.maps ?? '' })
  const [media, setMedia] = useState<MediaCatatan[]>(awal?.media ?? [])
  const [link, setLink] = useState('')
  const [mulai, setMulai] = useState('')
  const [err, setErr] = useState('')
  const [proses, setProses] = useState(false)
  const berkasRef = useRef<HTMLInputElement>(null)
  const pilihan = Array.from(new Set([...kategori, ...SARAN]))
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }))

  const tambahLink = () => {
    const u = link.trim()
    if (!u) return
    if (!infoMedia({ url: u, mulai })) { setErr(PESAN_MEDIA); return }
    setMedia((xs) => [...xs, { url: u, ...(mulai.trim() ? { mulai: mulai.trim() } : {}) }])
    setLink(''); setMulai(''); setErr('')
  }
  const tambahBerkas = async (files: FileList | null) => {
    if (!files?.length) return
    setProses(true); setErr('')
    const baru: MediaCatatan[] = []
    for (const f of Array.from(files)) {
      const video = f.type.startsWith('video/')
      if (!video && !f.type.startsWith('image/')) continue
      if (video && f.size > MAKS_VIDEO) { setErr(`Video "${f.name}" lebih dari 100 MB. Pakai link YouTube saja.`); continue }
      const kunci = newUid()
      await db.berkas.put({ kunci, blob: video ? f : await kecilkanFoto(f), tipe: video ? 'video' : 'foto', dibuat: Date.now() })
      baru.push({ berkas: kunci, tipe: video ? 'video' : 'foto' })
    }
    setMedia((xs) => [...xs, ...baru])
    setProses(false)
    if (berkasRef.current) berkasRef.current.value = ''
  }
  const hapusMedia = (i: number) => setMedia((xs) => xs.filter((_, j) => j !== i))
  const geser = (i: number, arah: -1 | 1) => setMedia((xs) => {
    const j = i + arah; if (j < 0 || j >= xs.length) return xs
    const ys = [...xs]; [ys[i], ys[j]] = [ys[j], ys[i]]; return ys
  })

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!d.judul.trim()) return
    const maps = d.maps.trim()
    if (maps && !/^https:\/\//.test(maps)) { setErr('Link Maps harus diawali https://'); return }
    const isi = { judul: d.judul.trim(), kategori: d.kategori.trim() || KATEGORI_AWAL, isi: d.isi.trim(), media, maps: maps || undefined, updatedAt: Date.now() }
    if (awal?.id) await db.catatan.update(awal.id, isi)
    else await db.catatan.add({ ...stamp(), ...isi, order: Date.now() })
    onClose()
  }

  return (
    <Sheet title={awal?.id ? 'Ubah catatan' : 'Tambah catatan'} onClose={onClose}>
      <form onSubmit={simpan} className="space-y-3 pb-5">
        <Field label="Judul">
          <input className={inputClass} autoFocus={!awal?.id} placeholder="Contoh: Rute jalan kaki hotel ke Masjidil Haram" value={d.judul} onChange={(e) => set({ judul: e.target.value })} />
        </Field>
        <Field label="Kategori" hint={!kategori.includes(d.kategori.trim()) && d.kategori.trim() ? `Kategori baru "${d.kategori.trim()}" akan dibuat.` : 'Pilih atau tulis kategori baru.'}>
          <input className={inputClass} value={d.kategori} onChange={(e) => set({ kategori: e.target.value })} />
        </Field>
        <div className="flex flex-wrap gap-1.5" aria-label="Pilih kategori">
          {pilihan.map((k) => (
            <button type="button" key={k} onClick={() => set({ kategori: k })} aria-pressed={k === d.kategori.trim()}
              className={`rounded-full px-3 py-1.5 text-[0.8rem] font-semibold ${k === d.kategori.trim() ? 'bg-nabawi text-white' : 'bg-nabawi-muda text-tinta'}`}>{k}</button>
          ))}
        </div>
        <Field label="Isi" hint="Pisahkan paragraf dengan baris kosong.">
          <textarea rows={5} className={inputClass} placeholder="Tulis apa saja yang ingin kamu ingat" value={d.isi} onChange={(e) => set({ isi: e.target.value })} />
        </Field>

        <div>
          <p className="mb-1.5 text-sm font-semibold">Foto & video</p>
          {media.length > 0 && (
            <ul className="mb-2 space-y-2">
              {media.map((m, i) => (
                <li key={(m.berkas ?? m.url ?? '') + i} className="flex items-center gap-2 rounded-xl border border-garis bg-white p-2">
                  <MediaKecil m={m} className="h-12 w-16" />
                  <span className="min-w-0 flex-1 truncate text-sm">{m.berkas ? (m.tipe === 'video' ? 'Video dari HP' : 'Foto dari HP') : m.url}</span>
                  <button type="button" onClick={() => geser(i, -1)} disabled={i === 0} aria-label="Pindah ke atas" className="h-8 w-8 rounded-full text-redup disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => geser(i, 1)} disabled={i === media.length - 1} aria-label="Pindah ke bawah" className="h-8 w-8 rounded-full text-redup disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => hapusMedia(i)} aria-label="Hapus media" className="h-8 w-8 rounded-full font-bold text-bata">×</button>
                </li>
              ))}
            </ul>
          )}
          <input ref={berkasRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => tambahBerkas(e.target.files)} aria-label="Pilih foto atau video dari HP" />
          <Button type="button" variant="ghost" className="w-full" disabled={proses} onClick={() => berkasRef.current?.click()}>{proses ? 'Menyimpan…' : '+ Foto atau video dari HP'}</Button>
          <div className="mt-2 flex gap-2">
            <input className={`${inputClass} min-w-0`} inputMode="url" placeholder="Atau tempel link YouTube/TikTok/Instagram/foto" value={link} onChange={(e) => { setLink(e.target.value); setErr('') }} />
            <input className={`${inputClass.replace('w-full', '')} w-[4.8rem] shrink-0`} placeholder="menit" value={mulai} onChange={(e) => setMulai(e.target.value)} aria-label="Menit mulai video (opsional)" />
          </div>
          {link.trim() && <Button type="button" variant="ghost" className="mt-2 w-full" onClick={tambahLink}>Tambahkan link</Button>}
          <p className="mt-1.5 text-xs text-redup">Foto & video dari HP hanya tersimpan di HP ini. Link ikut tersimpan di cadangan dan terlihat oleh partner.</p>
        </div>

        <Field label="Link Google Maps (boleh kosong)">
          <input className={inputClass} inputMode="url" placeholder="https://maps.app.goo.gl/…" value={d.maps} onChange={(e) => set({ maps: e.target.value })} />
        </Field>
        {err && <p role="alert" className="rounded-xl bg-bata/10 px-3 py-2 text-sm text-bata">{err}</p>}
        <Button type="submit" className="w-full" disabled={!d.judul.trim() || proses}>Simpan</Button>
      </form>
    </Sheet>
  )
}

// ── Kelola kategori ───────────────────────────────────────────────────────
function KategoriSheet({ semua, onClose }: { semua: CatatanPanduan[]; onClose: () => void }) {
  const kategori = kategoriDari(semua)
  const [baru, setBaru] = useState('')
  const [ganti, setGanti] = useState<{ dari: string; ke: string } | null>(null)
  const [hapus, setHapus] = useState<string | null>(null)
  const [pesan, setPesan] = useState('')
  const jumlah = (k: string) => semua.filter((c) => !c.kategoriSaja && (c.kategori || KATEGORI_AWAL) === k).length

  const tambah = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = baru.trim()
    if (!n) return
    if (kategori.some((k) => k.toLowerCase() === n.toLowerCase())) { setPesan(`Kategori "${n}" sudah ada.`); return }
    await db.catatan.add({ ...stamp(), judul: '', kategori: n, isi: '', media: [], kategoriSaja: true, order: Date.now() })
    setBaru(''); setPesan('')
  }
  const simpanGanti = async () => {
    if (!ganti) return
    const ke = ganti.ke.trim()
    if (ke && ke !== ganti.dari) {
      const now = Date.now()
      await db.catatan.filter((c) => !c.deleted && (c.kategori || KATEGORI_AWAL) === ganti.dari).modify({ kategori: ke, updatedAt: now })
    }
    setGanti(null)
  }
  const hapusKategori = async (k: string) => {
    const now = Date.now()
    // catatan di dalamnya dipindah ke Umum; penanda kategori kosong dihapus
    await db.catatan.filter((c) => !c.deleted && (c.kategori || KATEGORI_AWAL) === k).modify((c) => {
      if (c.kategoriSaja) { c.deleted = true } else { c.kategori = KATEGORI_AWAL }
      c.updatedAt = now
    })
    setHapus(null)
  }

  return (
    <Sheet title="Kategori Catatanku" onClose={onClose}>
      <div className="space-y-3 pb-5">
        {kategori.length === 0 && <p className="text-sm text-redup">Belum ada kategori.</p>}
        <ul className="divide-y divide-batu rounded-2xl border border-garis bg-white">
          {kategori.map((k) => (
            <li key={k} className="px-3.5 py-2.5">
              {ganti?.dari === k ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); simpanGanti() }}>
                  <input autoFocus className={inputClass} value={ganti.ke} onChange={(e) => setGanti({ dari: k, ke: e.target.value })} aria-label={`Nama baru kategori ${k}`} />
                  <button type="submit" className="shrink-0 rounded-xl bg-nabawi px-4 font-semibold text-white">Simpan</button>
                </form>
              ) : hapus === k ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="mr-auto">{jumlah(k) ? `Hapus "${k}"? ${jumlah(k)} catatan dipindah ke ${KATEGORI_AWAL}.` : `Hapus kategori "${k}"?`}</span>
                  <button onClick={() => hapusKategori(k)} className="font-bold text-bata">Hapus</button>
                  <button onClick={() => setHapus(null)} className="font-semibold text-redup">Batal</button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 font-semibold">{k} <span className="text-xs font-normal text-redup">{jumlah(k)} catatan</span></span>
                  <button onClick={() => setGanti({ dari: k, ke: k })} className="text-sm font-semibold text-nabawi">Ganti nama</button>
                  <button onClick={() => setHapus(k)} className="text-sm font-semibold text-bata">Hapus</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <form onSubmit={tambah} className="flex gap-2">
          <input className={inputClass} placeholder="Kategori baru, misal: Rute & transport" value={baru} onChange={(e) => { setBaru(e.target.value); setPesan('') }} aria-label="Nama kategori baru" />
          <button type="submit" disabled={!baru.trim()} className="shrink-0 rounded-xl bg-nabawi px-5 font-semibold text-white disabled:opacity-40">Tambah</button>
        </form>
        {pesan && <p role="alert" className="text-sm text-bata">{pesan}</p>}
      </div>
    </Sheet>
  )
}
