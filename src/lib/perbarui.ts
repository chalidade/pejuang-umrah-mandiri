// Pembaruan aplikasi: cek versi baru setiap aplikasi dibuka (dan tiap 30 menit),
// lalu muat ulang otomatis begitu versi baru siap, supaya pengguna tidak tertahan di versi lama.
import { registerSW } from 'virtual:pwa-register'
import { Capacitor } from '@capacitor/core'

if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, r) {
      if (!r) return
      let terakhir = 0
      const cek = () => {
        if (!navigator.onLine || Date.now() - terakhir < 60_000) return
        terakhir = Date.now()
        r.update().catch(() => {})
      }
      setInterval(cek, 30 * 60_000)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cek() })
      window.addEventListener('online', cek)
    },
  })
}
