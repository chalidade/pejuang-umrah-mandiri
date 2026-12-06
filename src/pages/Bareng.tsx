import { useState } from 'react'
import { Link } from 'react-router-dom'
import { exportCode, importCode, lastSync, shareMessage, type MergeResult } from '../lib/sync'
import { Button, PageHeader, inputClass } from '../components/ui'
import { ProKartu } from '../components/Pro'
import { useLisensi } from '../lib/lisensi'
import { AKUN_AKTIF, useAkun } from '../lib/akun'
import { berhenti, keluarGrup, mulaiLagi, sinkronGrup, useGrup } from '../lib/grup'
import { TombolGoogle } from '../components/Akun'
import { Avatar } from '../components/FotoProfil'

function summary(r: MergeResult) {
  const parts = [r.added && `${r.added} catatan baru`, r.updated && `${r.updated} diperbarui`, r.removed && `${r.removed} dihapus`].filter(Boolean)
  return parts.length ? `Berhasil digabung: ${parts.join(', ')}.` : 'Data kalian sudah sama. Tidak ada yang berubah.'
}

const jam = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

function Langkah({ n, selesai, judul, children }: { n: number; selesai: boolean; judul: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={`font-display grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold ${selesai ? 'bg-nabawi text-white' : 'bg-nabawi-muda text-nabawi'}`}>
        {selesai ? '✓' : n}
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        <span className={`block font-semibold leading-snug ${selesai ? 'text-redup' : ''}`}>{judul}</span>
        {children}
      </span>
    </li>
  )
}

export default function Bareng() {
  const { pro, kunci } = useLisensi()
  const { akun } = useAkun()
  const { grup, status, pesan, terakhir, baru } = useGrup()
  const [, paksa] = useState(0)
  const [yakin, setYakin] = useState(false)
  const [manual, setManual] = useState(!AKUN_AKTIF)
  const [terkirim, setTerkirim] = useState('')
  const stop = berhenti()
  const siap = AKUN_AKTIF && !!akun && pro

  const kirimKunci = async () => {
    const t = `Yuk umroh bareng di Pejuang Umrah Mandiri. Pakai kunci Pro kita: ${kunci}\n\n1. Buka pejuangumrah.my.id, masuk dengan Google.\n2. Pengaturan → Pejuang Umrah Pro → tempel kunci → Aktifkan.\nData kita langsung sama di dua HP.`
    try { if (navigator.share) { await navigator.share({ text: t }); return } } catch { /* dibatalkan */ }
    try { await navigator.clipboard.writeText(t); setTerkirim('Pesan tersalin. Kirim ke pasanganmu.') } catch { setTerkirim(t) }
  }

  return (
    <div>
      <PageHeader title="Umroh bareng" subtitle="Satu rencana untuk kamu dan pasangan, otomatis sama di dua HP." back="/" />
      <div className="space-y-4 px-5 pb-8">
        {AKUN_AKTIF && (
          <section className="rounded-[22px] bg-nabawi-muda p-4">
            <h2 className="mb-3 font-bold">Cara kerjanya</h2>
            <ol className="space-y-3 text-[0.95rem]">
              <Langkah n={1} selesai={!!akun} judul="Masing-masing masuk dengan akun Google">
                {!akun && <div className="mt-2.5 rounded-xl bg-white p-3"><TombolGoogle onHasil={() => paksa((x) => x + 1)} /></div>}
              </Langkah>
              <Langkah n={2} selesai={pro} judul="Aktifkan kunci Pro yang sama di HP kalian">
                {!pro && <p className="mt-1 text-sm text-redup">Satu kunci Pro berlaku untuk 2 HP: kamu dan pasangan.</p>}
              </Langkah>
              <Langkah n={3} selesai={siap && !!grup && grup.anggota.length > 1} judul="Selesai. Setiap perubahan otomatis muncul di HP pasangan">
                <p className="mt-1 text-sm text-redup">Tabungan, pengeluaran, checklist, persiapan, dan biaya. Semua perubahan tercatat di Aktivitas.</p>
              </Langkah>
            </ol>
          </section>
        )}

        {AKUN_AKTIF && akun && !pro && <ProKartu judul="Aktifkan Pro untuk umroh bareng">Satu kunci Pro untuk berdua. Masukkan kunci yang sama di HP pasanganmu.</ProKartu>}

        {siap && stop && (
          <section className="rounded-[22px] border border-garis p-4">
            <h2 className="text-lg font-bold">Sinkron berhenti di HP ini</h2>
            <p className="mt-1 text-sm text-redup">Data di HP ini tidak dikirim ke pasangan, dan perubahan pasangan tidak masuk.</p>
            <Button className="mt-3 w-full" onClick={() => { mulaiLagi(); paksa((x) => x + 1) }}>Mulai sinkron lagi</Button>
          </section>
        )}

        {siap && !stop && (
          <section className="rounded-[22px] border border-garis p-4 shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Grup kalian</h2>
              <span className={`text-sm font-semibold ${status === 'gagal' ? 'text-bata' : 'text-nabawi'}`}>
                {status === 'sinkron' ? 'Menyinkronkan…' : status === 'gagal' ? 'Belum tersinkron' : terakhir ? `Tersinkron ${jam(terakhir)}` : 'Menyiapkan…'}
              </span>
            </div>
            {status === 'gagal' && pesan && <p className="mt-1 text-sm text-bata">{pesan}</p>}
            <ul className="mt-3 space-y-2.5">
              {(grup?.anggota ?? []).map((a) => (
                <li key={a.sub} className="flex items-center gap-3">
                  <Avatar nama={a.nama} foto={a.foto} className="h-10 w-10" />
                  <span className="min-w-0 font-semibold">{a.nama || 'Anggota'}{a.sub === grup?.saya && <span className="font-normal text-redup"> (kamu)</span>}</span>
                </li>
              ))}
            </ul>
            {grup && grup.anggota.length < 2 && (
              <div className="mt-3 rounded-xl bg-emas-muda p-3 text-sm">
                <p>Menunggu pasangan. Minta dia masuk dengan Google, lalu memakai kunci Pro yang sama.</p>
                <Button variant="ghost" className="mt-2 w-full bg-white" onClick={kirimKunci}>Kirim kunci ke pasangan</Button>
                {terkirim && <p className="mt-2 break-all text-nabawi">{terkirim}</p>}
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link to="/bareng/aktivitas" className="relative grid place-items-center rounded-xl bg-nabawi py-3 font-semibold text-white">
                Lihat aktivitas
                {baru > 0 && <span className="absolute -top-1.5 -right-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-bata px-1.5 text-xs font-bold text-white">{baru > 99 ? '99+' : baru}</span>}
              </Link>
              <Button variant="ghost" disabled={status === 'sinkron'} onClick={() => sinkronGrup()}>Sinkron sekarang</Button>
            </div>
            {yakin ? (
              <div className="mt-3 space-y-2 text-sm">
                <p>Berhenti sinkron di HP ini? Data yang sudah ada tetap tersimpan.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" onClick={() => setYakin(false)}>Batal</Button>
                  <Button variant="danger" onClick={async () => { await keluarGrup().catch(() => {}); setYakin(false); paksa((x) => x + 1) }}>Berhenti</Button>
                </div>
              </div>
            ) : (
              <button onClick={() => setYakin(true)} className="mt-3 text-sm font-semibold text-redup underline">Berhenti sinkron di HP ini</button>
            )}
          </section>
        )}

        <p className="px-1 text-xs leading-relaxed text-redup">Kalau kalian mengubah catatan yang sama, yang terakhir diubah yang dipakai. Info medis dan kontak darurat tidak ikut dibagikan.</p>

        {pro && (
          <section>
            {AKUN_AKTIF && (
              <button onClick={() => setManual(!manual)} className="flex w-full items-center justify-between py-2 text-left font-semibold">
                Cara manual lewat WhatsApp
                <span className="text-redup">{manual ? '−' : '+'}</span>
              </button>
            )}
            {manual && <CaraManual />}
          </section>
        )}
        {!pro && !AKUN_AKTIF && <ProKartu judul="Umroh bareng untuk Pro">Satu lisensi Pro bisa dipakai di 2 HP: kamu dan partner.</ProKartu>}
      </div>
    </div>
  )
}

function CaraManual() {
  const [sent, setSent] = useState('')
  const [text, setText] = useState('')
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const last = lastSync()

  const send = async (mode: 'share' | 'copy') => {
    const msg = shareMessage(await exportCode())
    if (mode === 'share' && navigator.share) {
      try {
        await navigator.share({ text: msg })
        setSent('Pesan siap dikirim ke partner.')
        return
      } catch {
        /* dibatalkan: lanjut salin */
      }
    }
    try {
      await navigator.clipboard.writeText(msg)
      setSent('Pesan tersalin. Tempel di chat partner.')
    } catch {
      setText(msg)
      setSent('Salin teks di kotak bawah secara manual, lalu kirim ke partner.')
    }
  }

  const merge = async () => {
    setBusy(true)
    try {
      setResult({ ok: true, msg: summary(await importCode(text)) })
      setText('')
    } catch {
      setResult({ ok: false, msg: 'Kode tidak dikenali. Salin seluruh pesan dari partner, lalu tempel lagi.' })
    }
    setBusy(false)
  }

  return (
    <div className="space-y-4">
        <section className="rounded-[22px] border border-garis p-4 shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
          <h2 className="text-lg font-bold">Kirim dataku</h2>
          <p className="mt-0.5 text-sm text-redup">Berisi tanggal, hotel, langkah persiapan, checklist, estimasi biaya, tabungan, pengeluaran, dan kategorinya.</p>
          <div className="mt-3 flex gap-2">
            <Button className="flex-1" onClick={() => send('share')}>
              Kirim ke partner
            </Button>
            <Button variant="ghost" onClick={() => send('copy')}>
              Salin
            </Button>
          </div>
          {sent && (
            <p className="mt-2.5 text-sm font-semibold text-nabawi" role="status">
              {sent}
            </p>
          )}
        </section>

        <section className="rounded-[22px] border border-garis p-4 shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
          <h2 className="text-lg font-bold">Terima dari partner</h2>
          <p className="mt-0.5 text-sm text-redup">Tempel seluruh pesan yang dikirim partner.</p>
          <textarea
            rows={4}
            className={`${inputClass} mt-3 text-sm break-all`}
            placeholder="Tempel pesan di sini"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Pesan dari partner"
          />
          <Button className="mt-2 w-full" onClick={merge} disabled={!text.trim() || busy}>
            Gabungkan
          </Button>
          {result && (
            <p className={`mt-2.5 text-sm font-semibold ${result.ok ? 'text-nabawi' : 'text-bata'}`} role="status">
              {result.msg}
            </p>
          )}
        </section>
        <p className="px-1 text-xs leading-relaxed text-redup">
          Kalau kalian mengubah catatan yang sama, yang terakhir diubah yang menang. Info medis dan kontak darurat tidak ikut dikirim.
          {last && ` Terakhir digabung ${new Date(last).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}.`}
        </p>
    </div>
  )
}
