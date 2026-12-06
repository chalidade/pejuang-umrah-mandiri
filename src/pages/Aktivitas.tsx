// Riwayat perubahan dari anggota grup Umroh bareng.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, PageHeader } from '../components/ui'
import { Avatar } from '../components/FotoProfil'
import { riwayatGrup, sinkronGrup, tandaiDilihat, useGrup, type Riwayat } from '../lib/grup'

const hari = (t: number) => {
  const d = new Date(t), now = new Date()
  const sama = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  const kemarin = new Date(now); kemarin.setDate(now.getDate() - 1)
  if (sama(d, now)) return 'Hari ini'
  if (sama(d, kemarin)) return 'Kemarin'
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })
}
const jam = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

export default function Aktivitas() {
  const { grup } = useGrup()
  const [xs, setXs] = useState<Riwayat[]>([])
  const [saya, setSaya] = useState('')
  const [habis, setHabis] = useState(false)
  const [muat, setMuat] = useState(true)
  const [err, setErr] = useState('')
  const [pasanganSaja, setPasanganSaja] = useState(false)

  const ambil = async (sebelum?: number) => {
    setMuat(true); setErr('')
    try {
      const r = await riwayatGrup(sebelum)
      setSaya(r.saya)
      setXs((lama) => (sebelum ? [...lama, ...r.riwayat] : r.riwayat))
      setHabis(r.riwayat.length < 50)
    } catch (e) { setErr((e as Error).message) }
    setMuat(false)
  }

  useEffect(() => {
    tandaiDilihat()
    sinkronGrup().finally(() => ambil())
  }, [])

  const tampil = pasanganSaja ? xs.filter((x) => x.oleh !== saya) : xs
  const kelompok: [string, Riwayat[]][] = []
  for (const x of tampil) {
    const h = hari(x.waktu)
    if (kelompok.at(-1)?.[0] === h) kelompok.at(-1)![1].push(x)
    else kelompok.push([h, [x]])
  }

  return (
    <div>
      <PageHeader title="Aktivitas" subtitle="Perubahan yang dilakukan di grup Umroh bareng." back="/bareng" />
      <div className="px-5 pb-10">
        {!grup && !muat && !xs.length ? (
          <div className="rounded-2xl border border-garis p-5 text-center">
            <p className="font-semibold">Belum ada grup Umroh bareng</p>
            <p className="mt-1 text-sm text-redup">Masuk dengan Google dan aktifkan kunci Pro yang sama dengan pasanganmu.</p>
            <Link to="/bareng" className="mt-3 inline-block font-semibold text-nabawi underline">Atur Umroh bareng</Link>
          </div>
        ) : (
          <>
            <div className="mb-4 flex gap-2" role="tablist">
              {[['Semua', false], ['Dari pasangan', true]].map(([l, v]) => (
                <button key={String(l)} role="tab" aria-selected={pasanganSaja === v} onClick={() => setPasanganSaja(v as boolean)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${pasanganSaja === v ? 'bg-tinta text-white' : 'bg-white text-tinta ring-1 ring-garis'}`}>
                  {l}
                </button>
              ))}
            </div>
            {err && <p role="alert" className="mb-3 rounded-xl bg-bata/10 px-3 py-2 text-sm text-bata">{err}</p>}
            {!muat && !tampil.length && <p className="py-8 text-center text-redup">{pasanganSaja ? 'Belum ada perubahan dari pasangan.' : 'Belum ada aktivitas.'}</p>}
            {kelompok.map(([h, isi]) => (
              <section key={h} className="mb-5">
                <h2 className="mb-2 text-sm font-bold text-redup">{h}</h2>
                <ul className="divide-y divide-garis rounded-2xl border border-garis bg-white">
                  {isi.map((x) => {
                    const kamu = x.oleh === saya
                    return (
                      <li key={x.seq} className="flex gap-3 px-3.5 py-3">
                        <Avatar nama={x.nama} foto={x.foto} />
                        <p className="min-w-0 flex-1 text-[0.95rem] leading-snug">
                          <b>{kamu ? 'Kamu' : x.nama || 'Anggota lama'}</b> {x.ringkas}
                          <span className="mt-0.5 block text-xs text-redup">{jam(x.waktu)}</span>
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
            {muat && <p className="py-4 text-center text-sm text-redup">Memuat…</p>}
            {!muat && !habis && xs.length > 0 && <Button variant="ghost" className="w-full" onClick={() => ambil(xs.at(-1)!.seq)}>Muat yang lebih lama</Button>}
          </>
        )}
      </div>
    </div>
  )
}
