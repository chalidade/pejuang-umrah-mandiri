// Daftar yang urutannya bisa diubah dengan menyeret pegangan (sentuh, mouse, atau keyboard).
import type { ReactNode } from 'react'
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'

export type Pegangan = { label: string; props: Record<string, unknown>; ref: (el: HTMLElement | null) => void }

export function DaftarUrut<T>({ items, idOf, onUrut, render, as: Tag = 'ul', className, itemClass }: {
  items: T[]
  idOf: (t: T) => string
  onUrut: (ids: string[]) => void
  render: (t: T, pegangan: Pegangan, diseret: boolean) => ReactNode
  as?: 'ul' | 'ol'
  className?: string
  itemClass?: string
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = items.map(idOf)
  const selesai = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const dari = ids.indexOf(String(e.active.id)), ke = ids.indexOf(String(e.over.id))
    if (dari < 0 || ke < 0) return
    onUrut(arrayMove(ids, dari, ke))
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={selesai} modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={{
        screenReaderInstructions: { draggable: 'Tekan spasi untuk mengangkat, panah atas/bawah untuk memindah, spasi lagi untuk meletakkan.' },
        announcements: {
          onDragStart: () => 'Diangkat.',
          onDragOver: ({ over }) => (over ? `Posisi ${ids.indexOf(String(over.id)) + 1} dari ${ids.length}.` : ''),
          onDragEnd: ({ over }) => (over ? `Diletakkan di posisi ${ids.indexOf(String(over.id)) + 1}.` : 'Dibatalkan.'),
          onDragCancel: () => 'Dibatalkan.',
        },
      }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <Tag className={className}>
          {items.map((t) => <Baris key={idOf(t)} id={idOf(t)} className={itemClass} render={(p, d) => render(t, p, d)} />)}
        </Tag>
      </SortableContext>
    </DndContext>
  )
}

function Baris({ id, className, render }: { id: string; className?: string; render: (p: Pegangan, diseret: boolean) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: 'relative' }}
      className={`${className ?? ''} ${isDragging ? 'shadow-[0_14px_30px_rgba(11,31,75,0.18)]' : ''}`}>
      {render({ label: '', props: { ...attributes, ...listeners }, ref: setActivatorNodeRef }, isDragging)}
    </li>
  )
}

/** Pegangan ⋮⋮ untuk menyeret. */
export function Pegang({ p, nama }: { p: Pegangan; nama: string }) {
  return (
    <button type="button" ref={p.ref} {...p.props} aria-label={`Ubah urutan: ${nama}`}
      className="-ml-1 grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-[#a3aec4] active:cursor-grabbing">
      <svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor" aria-hidden>
        <circle cx="3" cy="3" r="1.6" /><circle cx="9" cy="3" r="1.6" /><circle cx="3" cy="9" r="1.6" /><circle cx="9" cy="9" r="1.6" /><circle cx="3" cy="15" r="1.6" /><circle cx="9" cy="15" r="1.6" />
      </svg>
    </button>
  )
}

/** Tombol pensil kecil. */
export function TombolUbah({ nama, onClick }: { nama: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Ubah ${nama}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#93a0b8] hover:bg-batu hover:text-nabawi">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
      </svg>
    </button>
  )
}
