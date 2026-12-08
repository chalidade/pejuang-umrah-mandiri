import { ProKartu } from '../components/Pro'
import { GRATIS, useLisensi } from '../lib/lisensi'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, defaultUid, newUid, softDelete, stamp } from '../db'
import { DEFAULT_CHECKLIST } from '../data/checklist'
import { PERLENGKAPAN, useKonten } from '../data/konten'
import { BeliKecil, ProdukList } from '../components/Produk'

const beliDari = () => new Map(PERLENGKAPAN.filter((p) => p.checklist).map((p) => [p.checklist!.toLowerCase(), p]))
import { useStepList, useSteps, type StepItem } from '../lib/hooks'
import { DaftarUrut, Pegang, TombolUbah } from '../components/Urut'
import type { ChecklistItem } from '../db'
import Sheet from '../components/Sheet'
import { Button, Check, Field, PageHeader, Progress, Tabs, inputClass } from '../components/ui'

type Tab = 'langkah' | 'barang'

export default function Persiapan() {
  const [tab, setTab] = useState<Tab>('langkah')
  return (
    <div>
      <PageHeader title="Persiapan" subtitle="Urus dokumen dan barang bawaan sebelum berangkat." />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'langkah', label: 'Langkah' },
          { value: 'barang', label: 'Barang bawaan' },
        ]}
      />
      {tab === 'langkah' ? <Langkah /> : <Barang />}
    </div>
  )
}

function Langkah() {
  const steps = useStepList()
  const status = useSteps()
  const [open, setOpen] = useState<string | null>(null)
  const { pro } = useLisensi()
  // langkah bawaan setelah langkah ke-3 hanya terbaca separuh di versi gratis; langkah buatan sendiri selalu terbuka
  const terkunci = (s: { custom: boolean; body?: string }, i: number) => !pro && !s.custom && i >= GRATIS.langkahPenuh && !!s.body
  const separuh = (t: string) => {
    const cut = t.slice(0, Math.ceil(t.length / 2))
    return cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)) + '…'
  }
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState('')
  const [editing, setEditing] = useState<StepItem | null>(null)
  const done = steps.filter((s) => s.done).length

  const toggle = (id: string) => db.steps.put({ ...status.get(id), id, done: !status.get(id)?.done, updatedAt: Date.now() })
  const remove = (id: string) => db.steps.put({ ...status.get(id), id, done: !!status.get(id)?.done, deleted: true, updatedAt: Date.now() })

  const urutkan = async (ids: string[]) => {
    const now = Date.now()
    const ubah = ids.flatMap((id, k) => {
      const cur = status.get(id)
      const lama = steps.find((x) => x.id === id)?.order
      const baru = (k + 1) * 1000
      return lama === baru ? [] : [{ ...cur, id, done: !!cur?.done, order: baru, updatedAt: now }]
    })
    if (ubah.length) await db.steps.bulkPut(ubah)
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await db.steps.put({ id: newUid(), custom: true, title: title.trim(), when: when.trim(), done: false, order: Date.now(), updatedAt: Date.now() })
    setTitle('')
    setWhen('')
  }

  return (
    <div className="px-5">
      <div className="mb-4">
        <Progress value={steps.length ? done / steps.length : 0} />
        <p className="mt-2 text-sm text-redup tabular-nums">
          {done} dari {steps.length} langkah selesai
        </p>
      </div>
      {steps.length === 0 && <p className="mb-4 rounded-2xl bg-nabawi-muda p-4 text-sm">Belum ada langkah. Tambahkan langkah persiapanmu di bawah.</p>}
      <DaftarUrut as="ol" className="space-y-2" items={steps} idOf={(x) => x.id} onUrut={urutkan}
        itemClass="rounded-2xl bg-white border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]"
        render={(s, pegangan) => {
          const i = steps.indexOf(s)
          const isOpen = open === s.id
          return (
            <>
              <div className="flex items-start gap-2 py-3 pr-1 pl-2">
                <Pegang p={pegangan} nama={s.title} />
                <button onClick={() => toggle(s.id)} aria-label={s.done ? `Tandai belum: ${s.title}` : `Tandai selesai: ${s.title}`} className="mt-2.5">
                  <Check checked={s.done} />
                </button>
                <button className="min-w-0 flex-1 py-1 pl-1 text-left" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen}>
                  <p className="text-xs font-semibold text-redup tabular-nums">Langkah {i + 1}</p>
                  <p className={`font-semibold ${s.done ? 'text-redup line-through' : ''}`}>{s.title}</p>
                  {s.when && <p className="text-sm text-redup">{s.when}</p>}
                </button>
                <TombolUbah nama={s.title} onClick={() => setEditing(s)} />
              </div>
              {isOpen && terkunci(s, i) && (
                <div className="border-t border-batu px-4 pt-3 pb-4 pl-13">
                  <div className="relative">
                    <p className="text-[0.95rem] leading-relaxed">{separuh(s.body ?? '')}</p>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white" aria-hidden />
                  </div>
                  <div className="mt-3">
                    <ProKartu judul="Lanjut baca dengan Pro">Penjelasan lengkap dan tips untuk langkah {i + 1} sampai {steps.length} ada di versi Pro.</ProKartu>
                  </div>
                </div>
              )}
              {isOpen && !terkunci(s, i) && (
                <div className="border-t border-batu px-4 pt-3 pb-4 pl-13">
                  {s.body ? <p className="text-[0.95rem] leading-relaxed">{s.body}</p> : <p className="text-sm text-redup">Belum ada penjelasan.</p>}
                  {s.tips.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {s.tips.map((t) => (
                        <li key={t} className="flex gap-2 text-sm text-redup">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emas" aria-hidden />
                          {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )
        }}
      />
      {steps.length > 0 && <p className="mt-2 text-center text-xs text-redup">Ketuk judul untuk detail · seret ⋮⋮ untuk mengubah urutan · pensil untuk mengubah.</p>}
      {editing && <StepSheet step={editing} terkunci={terkunci(editing, steps.findIndex((x) => x.id === editing.id))} onClose={() => setEditing(null)} onRemove={() => remove(editing.id)} />}
      <form onSubmit={add} className="mt-6 rounded-2xl bg-white p-4 border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
        <h2 className="mb-3 font-bold">Tambah langkah</h2>
        <div className="space-y-2">
          <input className={inputClass} placeholder="Contoh: Buat SIM internasional" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Nama langkah" />
          <div className="flex gap-2">
            <input className={inputClass} placeholder="Kapan? (opsional)" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Waktu langkah" />
            <button type="submit" className="shrink-0 rounded-xl bg-nabawi px-5 font-semibold text-white">
              Tambah
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

function StepSheet({ step, terkunci, onClose, onRemove }: { step: StepItem; terkunci?: boolean; onClose: () => void; onRemove: () => void }) {
  const status = useSteps()
  const [d, setD] = useState({ title: step.title, when: step.when, body: step.body ?? '', tips: step.tips.join('\n') })
  const set = (patch: Partial<typeof d>) => setD((x) => ({ ...x, ...patch }))

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!d.title.trim()) return
    const cur = status.get(step.id)
    await db.steps.put({
      ...cur,
      id: step.id,
      done: !!cur?.done,
      custom: step.custom || undefined,
      order: cur?.order,
      title: d.title.trim(),
      when: d.when.trim(),
      body: d.body.trim(),
      tips: d.tips
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      updatedAt: Date.now(),
    })
    onClose()
  }

  return (
    <Sheet title="Ubah langkah" onClose={onClose}>
      <form onSubmit={save} className="space-y-3 pb-5">
        <Field label="Nama langkah">
          <input className={inputClass} value={d.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Kapan" hint="Tampil di bawah nama langkah.">
          <input className={inputClass} placeholder="Misal: 1 minggu sebelum berangkat" value={d.when} onChange={(e) => set({ when: e.target.value })} />
        </Field>
        {!terkunci && <>
        <Field label="Penjelasan" hint="Tampil saat langkah dibuka.">
          <textarea rows={4} className={inputClass} placeholder="Apa yang perlu dilakukan di langkah ini" value={d.body} onChange={(e) => set({ body: e.target.value })} />
        </Field>
        <Field label="Tips" hint="Satu tips per baris. Tampil dengan titik kuning.">
          <textarea rows={3} className={inputClass} placeholder={'Misal: Catat kurs yang kamu dapat\nBawa uang pecahan kecil'} value={d.tips} onChange={(e) => set({ tips: e.target.value })} />
        </Field>
        </>}
        <Button type="submit" className="w-full" disabled={!d.title.trim()}>
          Simpan perubahan
        </Button>
        <Button
          type="button"
          variant="danger"
          className="w-full"
          onClick={() => {
            onRemove()
            onClose()
          }}
        >
          Hapus langkah
        </Button>
      </form>
    </Sheet>
  )
}

function Barang() {
  useKonten()
  const BELI = beliDari()
  const all = useLiveQuery(() => db.checklist.toArray(), [])
  const [draft, setDraft] = useState('')
  const [group, setGroup] = useState(Object.keys(DEFAULT_CHECKLIST)[0])
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [ubahBarang, setUbahBarang] = useState<ChecklistItem | null>(null)
  const [kelompokBaru, setKelompokBaru] = useState('')
  const [pesanKelompok, setPesanKelompok] = useState('')
  const inputBarang = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (all && all.length === 0) {
      db.checklist.bulkAdd(Object.entries(DEFAULT_CHECKLIST).flatMap(([g, labels]) => labels.map((label) => ({ group: g, label, done: false, uid: defaultUid(g, label), updatedAt: 0 }))))
    }
  }, [all])

  if (!all) return null
  const aktif = all.filter((i) => !i.deleted)
  const items = aktif.filter((i) => !i.kelompok)
  // Kelompok = yang punya barang atau dibuat kosong, urut sesuai bawaan lalu buatan sendiri
  const groups = Array.from(new Set([...Object.keys(DEFAULT_CHECKLIST), ...aktif.map((i) => i.group)])).filter((g) => aktif.some((i) => i.group === g))
  // urutan dalam kelompok: yang diatur pengguna, lalu urutan bawaan, lalu barang tambahan sesuai waktu dibuat
  const kunciUrut = (it: ChecklistItem) => {
    if (it.order != null) return it.order
    const k = DEFAULT_CHECKLIST[it.group]?.indexOf(it.label) ?? -1
    return k >= 0 && !it.custom ? (k + 1) * 1000 : 1e12 + (it.id ?? 0)
  }
  const urutkan = async (ids: string[]) => {
    const now = Date.now()
    await db.transaction('rw', db.checklist, async () => {
      for (const [k, id] of ids.entries()) {
        const it = items.find((x) => String(x.id) === id)
        if (it && kunciUrut(it) !== (k + 1) * 1000) await db.checklist.update(it.id!, { order: (k + 1) * 1000, updatedAt: now })
      }
    })
  }
  const doneCount = items.filter((i) => i.done).length
  const typed = group.trim()
  const isNew = typed !== '' && !groups.some((g) => g.toLowerCase() === typed.toLowerCase())

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || !typed) return
    const g = groups.find((x) => x.toLowerCase() === typed.toLowerCase()) ?? typed
    await db.checklist.add({ group: g, label: draft.trim(), done: false, custom: true, ...stamp() })
    setGroup(g)
    setDraft('')
  }

  const tambahKelompok = async (e: React.FormEvent) => {
    e.preventDefault()
    const nama = kelompokBaru.trim()
    if (!nama) return
    if (groups.some((g) => g.toLowerCase() === nama.toLowerCase())) { setPesanKelompok(`Kategori "${nama}" sudah ada.`); return }
    await db.checklist.add({ group: nama, label: '', done: false, custom: true, kelompok: true, ...stamp() })
    setKelompokBaru('')
    setPesanKelompok('')
    setGroup(nama)
  }
  const isiKelompok = (g: string) => {
    setGroup(g)
    inputBarang.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => inputBarang.current?.focus({ preventScroll: true }), 350)
  }

  const rename = async () => {
    if (!renaming) return
    const to = renaming.to.trim()
    if (to && to !== renaming.from) {
      const now = Date.now()
      await db.checklist.filter((i) => i.group === renaming.from && !i.deleted).modify({ group: to, updatedAt: now })
      if (group === renaming.from) setGroup(to)
    }
    setRenaming(null)
  }

  const removeGroup = async (g: string) => {
    const now = Date.now()
    await db.checklist.filter((i) => i.group === g && !i.deleted).modify({ deleted: true, updatedAt: now })
    if (group === g) setGroup('')
    setDeleting(null)
  }

  return (
    <div className="px-5">
      <p className="mb-4 text-sm text-redup tabular-nums">
        {doneCount} dari {items.length} barang sudah siap
      </p>
      {items.length === 0 && <p className="mb-4 rounded-2xl bg-nabawi-muda p-4 text-sm">Daftar barang kosong. Tambahkan barang bawaanmu di bawah.</p>}
      <div className="space-y-5">
        {groups.map((g) => {
          const list = items.filter((i) => i.group === g).sort((a, b) => kunciUrut(a) - kunciUrut(b))
          return (
            <div key={g}>
              {renaming?.from === g ? (
                <form
                  className="mb-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    rename()
                  }}
                >
                  <input autoFocus className={inputClass} value={renaming.to} onChange={(e) => setRenaming({ from: g, to: e.target.value })} aria-label={`Nama baru kategori ${g}`} />
                  <button type="submit" className="shrink-0 rounded-xl bg-nabawi px-4 font-semibold text-white">
                    Simpan
                  </button>
                  <button type="button" onClick={() => setRenaming(null)} className="shrink-0 px-1 text-sm font-semibold text-redup">
                    Batal
                  </button>
                </form>
              ) : (
                <div className="mb-2 flex flex-wrap items-center gap-1">
                  <button onClick={() => setRenaming({ from: g, to: g })} className="flex min-w-0 items-center gap-1.5 text-left font-bold" aria-label={`Ganti nama kategori ${g}`}>
                    <span className="truncate">{g}</span>
                    <svg className="shrink-0 text-[#93a0b8]" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4" />
                    </svg>
                  </button>
                  <span className="ml-1 text-xs text-redup tabular-nums">{list.length}</span>
                  <span className="flex-1" />
                  {deleting === g ? (
                    <span className="flex basis-full items-center justify-end gap-3 rounded-xl bg-bata/10 px-3 py-2 text-sm">
                      <span className="mr-auto text-tinta">{list.length ? `Hapus kategori & ${list.length} barang?` : 'Hapus kategori ini?'}</span>
                      <button onClick={() => removeGroup(g)} className="font-bold text-bata">
                        Hapus
                      </button>
                      <button onClick={() => setDeleting(null)} className="font-semibold text-redup">
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button onClick={() => setDeleting(g)} aria-label={`Hapus kategori ${g}`} className="grid h-9 w-9 place-items-center rounded-full text-[#93a0b8] hover:bg-bata/10 hover:text-bata">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                      </svg>
                    </button>
                  )}
                </div>
              )}
              {list.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-garis bg-white/60 px-4 py-4 text-sm">
                  <p className="text-redup">Belum ada barang di kategori ini.</p>
                  <button onClick={() => isiKelompok(g)} className="mt-1.5 font-semibold text-nabawi">+ Tambah barang ke {g}</button>
                </div>
              ) : (
              <DaftarUrut items={list} idOf={(it) => String(it.id)} onUrut={urutkan}
                className="divide-y divide-batu rounded-2xl bg-white border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]"
                itemClass="flex items-center gap-1 bg-white py-1 pr-1 pl-2 first:rounded-t-2xl last:rounded-b-2xl"
                render={(it, pegangan) => (
                  <>
                    <Pegang p={pegangan} nama={it.label} />
                    <button className="flex min-w-0 flex-1 items-center gap-3 py-1.5 text-left" onClick={() => db.checklist.update(it.id!, { done: !it.done, updatedAt: Date.now() })}>
                      <Check checked={it.done} />
                      <span className={`min-w-0 ${it.done ? 'text-redup line-through' : ''}`}>{it.label}</span>
                    </button>
                    {!it.done && BELI.get(it.label.toLowerCase()) && <BeliKecil produk={BELI.get(it.label.toLowerCase())!} />}
                    <TombolUbah nama={it.label} onClick={() => setUbahBarang(it)} />
                  </>
                )}
              />
              )}
            </div>
          )
        })}
      </div>
      {ubahBarang && <BarangSheet item={ubahBarang} groups={groups} onClose={() => setUbahBarang(null)} />}
      <form onSubmit={add} className="mt-6 rounded-2xl bg-white p-4 border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
        <h2 className="mb-3 font-bold">Tambah barang</h2>
        <div className="space-y-2">
          <input ref={inputBarang} className={inputClass} placeholder="Contoh: kain ihram" value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Nama barang" />
          <div className="flex gap-2">
            <input className={inputClass} placeholder="Kategori, pilih atau tulis baru" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Kategori" />
            <button type="submit" disabled={!draft.trim() || !typed} className="shrink-0 rounded-xl bg-nabawi px-5 font-semibold text-white disabled:opacity-40">
              Tambah
            </button>
          </div>
          {isNew && <p className="text-xs font-semibold text-nabawi">Kategori baru "{typed}" akan dibuat.</p>}
          {groups.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1" aria-label="Pilih kategori">
              {groups.map((g) => (
                <button
                  type="button"
                  key={g}
                  onClick={() => setGroup(g)}
                  aria-pressed={g === typed}
                  className={`rounded-full px-3 py-1.5 text-[0.8rem] font-semibold ${g === typed ? 'bg-nabawi text-white' : 'bg-nabawi-muda text-tinta'}`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </div>
      </form>
      <form onSubmit={tambahKelompok} className="mt-4 rounded-2xl bg-white p-4 border border-garis shadow-[0_6px_18px_rgba(24,87,240,0.07)]">
        <h2 className="font-bold">Tambah kategori</h2>
        <p className="mb-3 text-sm text-redup">Buat kategori dulu, barangnya bisa ditambah belakangan.</p>
        <div className="flex gap-2">
          <input className={inputClass} placeholder="Contoh: Obat-obatan" value={kelompokBaru} onChange={(e) => { setKelompokBaru(e.target.value); setPesanKelompok('') }} aria-label="Nama kategori baru" />
          <button type="submit" disabled={!kelompokBaru.trim()} className="shrink-0 rounded-xl bg-nabawi px-5 font-semibold text-white disabled:opacity-40">Tambah</button>
        </div>
        {pesanKelompok && <p role="alert" className="mt-2 text-sm text-bata">{pesanKelompok}</p>}
      </form>
      <div className="mt-6">
        <ProdukList items={PERLENGKAPAN} judul="Belanja perlengkapan" />
      </div>
    </div>
  )
}

function BarangSheet({ item, groups, onClose }: { item: ChecklistItem; groups: string[]; onClose: () => void }) {
  const [label, setLabel] = useState(item.label)
  const [group, setGroup] = useState(item.group)
  const typed = group.trim()
  const isNew = typed !== '' && !groups.some((g) => g.toLowerCase() === typed.toLowerCase())
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!label.trim() || !typed) return
    const g = groups.find((x) => x.toLowerCase() === typed.toLowerCase()) ?? typed
    const pindah = g !== item.group
    await db.checklist.update(item.id!, { label: label.trim(), group: g, ...(pindah ? { order: Date.now() } : {}), updatedAt: Date.now() })
    onClose()
  }
  return (
    <Sheet title="Ubah barang" onClose={onClose}>
      <form onSubmit={save} className="space-y-3 pb-5">
        <Field label="Nama barang">
          <input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field label="Kategori" hint={isNew ? `Kategori baru "${typed}" akan dibuat.` : 'Pilih atau tulis kategori baru.'}>
          <input className={inputClass} value={group} onChange={(e) => setGroup(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-1.5" aria-label="Pilih kategori">
          {groups.map((g) => (
            <button type="button" key={g} onClick={() => setGroup(g)} aria-pressed={g === typed}
              className={`rounded-full px-3 py-1.5 text-[0.8rem] font-semibold ${g === typed ? 'bg-nabawi text-white' : 'bg-nabawi-muda text-tinta'}`}>
              {g}
            </button>
          ))}
        </div>
        <Button type="submit" className="w-full" disabled={!label.trim() || !typed}>Simpan perubahan</Button>
        <Button type="button" variant="danger" className="w-full" onClick={() => { softDelete('checklist', item.id!); onClose() }}>Hapus barang</Button>
      </form>
    </Sheet>
  )
}
