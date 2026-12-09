import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Persiapan from './pages/Persiapan'
import Biaya from './pages/Biaya'
import { lazy, Suspense } from 'react'
import Panduan, { IbadahDetail, TempatDetail, TipDetail } from './pages/Ibadah'
import { CatatanDetail } from './pages/Catatan'
const Kelola = lazy(() => import('./pages/Kelola'))
const AdminLisensi = lazy(() => import('./pages/AdminLisensi'))
const Privasi = lazy(() => import('./pages/Privasi'))
import Penghitung from './pages/Penghitung'
import Darurat from './pages/Darurat'
import Pengaturan from './pages/Pengaturan'
import Bareng from './pages/Bareng'
import ScrollTop from './components/ScrollTop'
import Onboarding from './pages/Onboarding'
import { useTripRow } from './lib/hooks'
import { mulaiOtomatis } from './lib/akun'
import { mulaiOtomatisGrup } from './lib/grup'
import Aktivitas from './pages/Aktivitas'
import Gerbang from './pages/Gerbang'
import { useLisensi } from './lib/lisensi'
import { segarkanKonten } from './data/konten'

mulaiOtomatis()
mulaiOtomatisGrup()
// konten Panduan terbaru dari server: saat dibuka dan tiap kembali ke aplikasi
void segarkanKonten(true)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void segarkanKonten() })

export default function App() {
  const trip = useTripRow()
  const lisensi = useLisensi()
  if (trip === undefined) return null
  // halaman tim konten bisa dibuka langsung tanpa melewati perkenalan dan tanpa lisensi
  const kelola = /\/(kelola|admin-lisensi|privasi)\/?$/.test(window.location.pathname)
  // aplikasi full premium: tanpa lisensi aktif, yang tampil hanya gerbang (penjelasan + aktivasi/beli)
  if (lisensi.aktif && !kelola) {
    if (lisensi.status === 'memeriksa') return null
    if (lisensi.status === 'gratis') return <Gerbang />
  }
  if (!trip?.onboarded && !kelola) return <Onboarding initial={trip} tanpaSambutan={lisensi.aktif} />

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <ScrollTop />
      <Routes>
        <Route
          path="admin-lisensi"
          element={
            <div className="mx-auto min-h-dvh max-w-md bg-marmer">
              <Suspense fallback={null}>
                <AdminLisensi />
              </Suspense>
            </div>
          }
        />
        <Route
          path="privasi"
          element={
            <div className="mx-auto min-h-dvh max-w-md bg-marmer">
              <Suspense fallback={null}>
                <Privasi />
              </Suspense>
            </div>
          }
        />
        <Route
          path="kelola"
          element={
            <div className="mx-auto min-h-dvh max-w-md bg-marmer">
              <Suspense fallback={null}>
                <Kelola />
              </Suspense>
            </div>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="persiapan" element={<Persiapan />} />
          <Route path="biaya" element={<Biaya />} />
          <Route path="ibadah" element={<Panduan />} />
          <Route path="ibadah/tempat/:id" element={<TempatDetail />} />
          <Route path="ibadah/tips/:id" element={<TipDetail />} />
          <Route path="ibadah/hitung" element={<Penghitung />} />
          <Route path="ibadah/catatan/:uid" element={<CatatanDetail />} />
          <Route path="ibadah/:id" element={<IbadahDetail />} />
          <Route path="darurat" element={<Darurat />} />
          <Route path="pengaturan" element={<Pengaturan />} />
          <Route path="bareng" element={<Bareng />} />
          <Route path="bareng/aktivitas" element={<Aktivitas />} />
          <Route path="*" element={<Home />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
