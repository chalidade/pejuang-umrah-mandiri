// Server lisensi Pejuang Umrah — Cloudflare Worker + D1.
// Lisensi sekali bayar seumur hidup, maksimal MAKS_HP perangkat per kunci.
//
// Publik
//   GET  /kunci-publik                  kunci publik untuk memeriksa token di aplikasi (ECDSA P-256, JWK)
//   POST /aktivasi  {kunci, perangkat, namaPerangkat?}  -> {token}
//   POST /cek       {kunci, perangkat}  -> {status: 'aktif' | 'dicabut' | 'tidak-terdaftar'}
// Admin (header Authorization: Bearer <ADMIN_KUNCI>)
//   GET  /admin/lisensi                 daftar lisensi + perangkat
//   POST /admin/lisensi {nama, kontak?, catatan?}  -> lisensi baru
//   POST /admin/cabut {kunci, alasan?} · /admin/pulihkan {kunci} · /admin/lepas {kunci, perangkat}
//
// Akun & cadangan (Login Google, untuk semua pengguna)
//   POST   /akun/masuk {idToken}          -> {sesi, email, nama}   (idToken = Google ID token)
//   GET    /cadangan                       -> {data, diperbarui}    (header Authorization: Bearer <sesi>)
//   PUT    /cadangan {data, diperbarui}    -> {ok}
//   DELETE /akun                           hapus akun + cadangan
// Umroh bareng (grup, sinkron otomatis antar anggota; butuh sesi Google)
//   Satu kunci lisensi Pro = satu grup. Setiap akun yang login dan memakai kunci itu otomatis satu grup.
//   GET    /grup                           grup saya + anggota
//   POST   /grup {kunci, nama, foto}       masuk grup milik kunci ini (dibuat kalau belum ada)
//   DELETE /grup/saya                      keluar dari grup (berhenti sinkron)
//   POST   /grup/kirim {perubahan[], awal} kirim catatan yang berubah
//   GET    /grup/tarik?sejak=N             catatan yang berubah sesudah urutan N
//   GET    /grup/riwayat?sebelum=N         riwayat perubahan (terbaru dulu)
//
// Konten Panduan (diedit tim lewat Kelola konten; aplikasi menyimpan salinannya untuk offline)
//   GET  /konten                        -> {data, versi}   (data null kalau belum pernah diterbitkan)
//   GET  /foto/<nama>                   foto unggahan admin
//   POST /usulan {usulan, dari}         usulan dari anggota tim (tanpa login)
//   Admin: PUT /admin/konten {data, versiDasar} · POST /admin/foto (isi = file JPEG/PNG/WEBP)
//          GET /admin/usulan · POST /admin/usulan/tandai {id, status: 'diterima'|'ditolak'}
//
// Pembelian lisensi lewat BorderPay (secret Worker: BORDERPAY_KEY = API key bp_live_/bp_test_, BORDERPAY_TOKEN = token webhook bpt_)
//   POST /beli {nama, wa, jumlah?}      -> {ref, pay_url}   1 lisensi Rp HARGA_LISENSI, atau grup >= 3 lisensi @ Rp HARGA_GRUP
//   GET  /beli/<ref>                    -> {status, kunci?, kunciSemua?} kunci lisensi muncul begitu lunas
//   POST /borderpay/webhook             notifikasi BorderPay (cek header x-borderpay-token)
//
// Token = base64url(JSON payload) + "." + base64url(tanda tangan). Aplikasi memeriksanya tanpa internet.

const HARGA_LISENSI = 79000 // rupiah per lisensi (2 HP); bisa diganti lewat variabel Worker HARGA_LISENSI
const HARGA_GRUP = 69000 // rupiah per lisensi untuk paket grup (variabel HARGA_GRUP)
const MIN_GRUP = 3
const MAKS_GRUP = 50
const BP_API = 'https://borderpay.id/api/v1'
const MAKS_HP = 2 // bawaan; tiap kunci bisa punya batas sendiri (kolom lisensi.maks)
const BATAS_MAKS = 20
const maksKunci = (lis) => (Number.isInteger(lis?.maks) && lis.maks > 0 ? lis.maks : MAKS_HP)
const ASAL = ['https://pejuangumrah.my.id', 'https://www.pejuangumrah.my.id', 'https://chalidade.github.io', 'http://localhost:5173', 'http://localhost:4173', 'capacitor://localhost', 'https://localhost']
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // tanpa 0/O, 1/I agar tidak salah ketik

const SESI_HARI = 365
const MAKS_ANGGOTA = 6
const MAKS_KIRIM = 300
const MAKS_REKAMAN = 20_000 // karakter per catatan
const TABEL_GRUP = ['trip', 'steps', 'checklist', 'expenses', 'deposits', 'costs', 'categories', 'catatan']
// isi awal Panduan (yang dulu dikelola lewat GitHub): dimasukkan ke D1 saat /konten pertama kali diminta
import kontenAwal from '../../src/data/konten.json'

const MAKS_CADANGAN = 1_000_000 // karakter
const MAKS_KONTEN = 1_500_000 // karakter JSON konten Panduan
const MAKS_FOTO = 1_200_000 // byte per foto (aplikasi mengecilkan dulu ke 1600 px)
const MAKS_USULAN = 200_000 // karakter per usulan
const MAKS_USULAN_ANTRE = 200
const TIPE_FOTO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const SKEMA = [
  `CREATE TABLE IF NOT EXISTS pesanan (ref TEXT PRIMARY KEY, nama TEXT NOT NULL, wa TEXT NOT NULL, harga INTEGER NOT NULL, status TEXT NOT NULL, kunci TEXT, pay_url TEXT, dibuat INTEGER NOT NULL, dibayar INTEGER)`,
  `CREATE TABLE IF NOT EXISTS konten (id INTEGER PRIMARY KEY, data TEXT NOT NULL, versi INTEGER NOT NULL, diubah INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS foto (nama TEXT PRIMARY KEY, tipe TEXT NOT NULL, isi TEXT NOT NULL, ukuran INTEGER NOT NULL, dibuat INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS usulan (id INTEGER PRIMARY KEY AUTOINCREMENT, isi TEXT NOT NULL, dari TEXT, dibuat INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'baru')`,
  `CREATE TABLE IF NOT EXISTS lisensi (kunci TEXT PRIMARY KEY, nama TEXT NOT NULL, kontak TEXT, catatan TEXT, dibuat INTEGER NOT NULL, dicabut INTEGER, alasan TEXT)`,
  `CREATE TABLE IF NOT EXISTS perangkat (kunci TEXT NOT NULL, perangkat TEXT NOT NULL, nama TEXT, aktif INTEGER NOT NULL, terakhir INTEGER NOT NULL, PRIMARY KEY (kunci, perangkat))`,
  `CREATE TABLE IF NOT EXISTS pengaturan (nama TEXT PRIMARY KEY, nilai TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS akun (sub TEXT PRIMARY KEY, email TEXT, nama TEXT, dibuat INTEGER NOT NULL, terakhir INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS cadangan (sub TEXT PRIMARY KEY, data TEXT NOT NULL, diperbarui INTEGER NOT NULL, ukuran INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS grup (id TEXT PRIMARY KEY, kode TEXT UNIQUE NOT NULL, kunci TEXT, dibuat INTEGER NOT NULL, oleh TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS anggota (grup TEXT NOT NULL, sub TEXT NOT NULL, nama TEXT, foto TEXT, bergabung INTEGER NOT NULL, PRIMARY KEY (grup, sub))`,
  `CREATE INDEX IF NOT EXISTS anggota_sub ON anggota (sub)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS grup_kunci ON grup (kunci)`,
  `CREATE TABLE IF NOT EXISTS riwayat (seq INTEGER PRIMARY KEY AUTOINCREMENT, grup TEXT NOT NULL, oleh TEXT NOT NULL, tabel TEXT, uid TEXT, aksi TEXT NOT NULL, ringkas TEXT NOT NULL, waktu INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS riwayat_grup ON riwayat (grup, seq)`,
  `CREATE TABLE IF NOT EXISTS rekaman (grup TEXT NOT NULL, tabel TEXT NOT NULL, uid TEXT NOT NULL, data TEXT NOT NULL, diperbarui INTEGER NOT NULL, seq INTEGER NOT NULL, oleh TEXT NOT NULL, PRIMARY KEY (grup, tabel, uid))`,
  `CREATE INDEX IF NOT EXISTS rekaman_seq ON rekaman (grup, seq)`,
]
let siap = null

// ── util ─────────────────────────────────────────────────────────────────
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const enc = (s) => new TextEncoder().encode(s)
const rapikanKunci = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^PUM/, '')
const formatKunci = (raw) => `PUM-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
const validPerangkat = (s) => typeof s === 'string' && /^[\w-]{8,64}$/.test(s)

function kunciBaru() {
  const b = crypto.getRandomValues(new Uint8Array(12))
  return formatKunci([...b].map((x) => HURUF[x % HURUF.length]).join(''))
}

/** Panggil API BorderPay dengan API key project (hanya di server). */
async function borderpay(env, path, init = {}) {
  const r = await fetch(`${env.BORDERPAY_API || BP_API}${path}`, { ...init, headers: { Authorization: `Bearer ${env.BORDERPAY_KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.message || j.error || `BorderPay menolak (kode ${r.status}).`)
  return j
}

/** Pesanan lunas: buat kunci lisensi sekali saja (aman dipanggil berkali-kali dari webhook & cek status). */
async function selesaikanPesanan(env, ref) {
  // kunci baris dulu supaya dua permintaan bersamaan tidak membuat dua lisensi
  const klaim = await env.DB.prepare("UPDATE pesanan SET status = 'proses' WHERE ref = ? AND kunci IS NULL AND status != 'proses'").bind(ref).run()
  if (!klaim.meta.changes) return env.DB.prepare('SELECT * FROM pesanan WHERE ref = ?').bind(ref).first()
  const ps = await env.DB.prepare('SELECT * FROM pesanan WHERE ref = ?').bind(ref).first()
  const n = Math.max(1, Number(ps.jumlah) || 1)
  const semua = []
  while (semua.length < n) {
    const k = kunciBaru()
    if (!semua.includes(k) && !(await env.DB.prepare('SELECT 1 FROM lisensi WHERE kunci = ?').bind(k).first())) semua.push(k)
  }
  const now = Date.now()
  await env.DB.batch([
    ...semua.map((k, i) => env.DB.prepare('INSERT INTO lisensi (kunci, nama, kontak, catatan, dibuat, maks) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(k, n > 1 ? `${ps.nama} (grup ${i + 1}/${n})` : ps.nama, ps.wa, `BorderPay ${ref}${n > 1 ? ` · paket grup ${n} lisensi` : ''}`, now, MAKS_HP)),
    env.DB.prepare("UPDATE pesanan SET status = 'paid', kunci = ?, kunci_semua = ?, dibayar = ? WHERE ref = ?").bind(semua[0], JSON.stringify(semua), now, ref),
  ])
  return { ...ps, status: 'paid', kunci: semua[0], kunci_semua: JSON.stringify(semua), dibayar: now }
}

/** Tanya BorderPay langsung (sumber kebenaran), lalu selesaikan kalau sudah lunas. */
async function cekPesanan(env, ref) {
  const ps = await env.DB.prepare('SELECT * FROM pesanan WHERE ref = ?').bind(ref).first()
  if (!ps || ps.kunci || !env.BORDERPAY_KEY) return ps
  const st = await borderpay(env, `/payments/${encodeURIComponent(ref)}`).catch(() => null)
  if (st?.status === 'paid' && Number(st.order_amount ?? ps.harga) >= ps.harga) return selesaikanPesanan(env, ref)
  if (st?.status && ps.status !== 'proses') {
    // lunas tapi nominalnya kurang dari tagihan: jangan buat kunci, tandai untuk dicek admin
    const baru = st.status === 'paid' ? 'kurang_bayar' : String(st.status)
    if (baru !== ps.status) await env.DB.prepare('UPDATE pesanan SET status = ? WHERE ref = ?').bind(baru, ref).run()
    return { ...ps, status: baru }
  }
  return ps
}

function cors(req) {
  const o = req.headers.get('Origin')
  return {
    'Access-Control-Allow-Origin': o && ASAL.includes(o) ? o : ASAL[0],
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(req) } })
const gagal = (req, pesan, status) => json(req, { error: pesan }, status)

async function init(env) {
  if (!siap) siap = env.DB.batch(SKEMA.map((s) => env.DB.prepare(s)))
    // kolom akun di perangkat: HP yang diaktifkan sambil login Google. Gagal = kolom sudah ada.
    .then(() => env.DB.prepare('ALTER TABLE perangkat ADD COLUMN akun TEXT').run().catch(() => {}))
    // batas perangkat per kunci (kosong = MAKS_HP)
    .then(() => env.DB.prepare('ALTER TABLE lisensi ADD COLUMN maks INTEGER').run().catch(() => {}))
    // paket grup: satu pesanan berisi beberapa kunci
    .then(() => env.DB.prepare('ALTER TABLE pesanan ADD COLUMN jumlah INTEGER').run().catch(() => {}))
    .then(() => env.DB.prepare('ALTER TABLE pesanan ADD COLUMN kunci_semua TEXT').run().catch(() => {}))
    .catch((e) => { siap = null; throw e })
  return siap
}

async function pasanganKunci(env) {
  const row = await env.DB.prepare(`SELECT nilai FROM pengaturan WHERE nama = 'kunci-tanda-tangan'`).first()
  if (row) return JSON.parse(row.nilai)
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const nilai = { privat: await crypto.subtle.exportKey('jwk', kp.privateKey), publik: await crypto.subtle.exportKey('jwk', kp.publicKey) }
  // INSERT OR IGNORE: kalau dua permintaan pertama datang bersamaan, yang tersimpan duluan yang dipakai
  await env.DB.prepare(`INSERT OR IGNORE INTO pengaturan (nama, nilai) VALUES ('kunci-tanda-tangan', ?)`).bind(JSON.stringify(nilai)).run()
  const simpan = await env.DB.prepare(`SELECT nilai FROM pengaturan WHERE nama = 'kunci-tanda-tangan'`).first()
  return JSON.parse(simpan.nilai)
}

async function tandaTangan(env, payload) {
  const { privat } = await pasanganKunci(env)
  const key = await crypto.subtle.importKey('jwk', privat, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const body = b64u(enc(JSON.stringify(payload)))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(body))
  return `${body}.${b64u(sig)}`
}

const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0))
const dariJson = (bytes) => JSON.parse(new TextDecoder().decode(bytes))

// ── Google ID token ──────────────────────────────────────────────────────
let jwksCache = { kunci: null, sampai: 0 }
async function kunciGoogle() {
  if (jwksCache.kunci && Date.now() < jwksCache.sampai) return jwksCache.kunci
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs')
  const j = await r.json()
  const umur = Number((r.headers.get('cache-control') ?? '').match(/max-age=(\d+)/)?.[1] ?? 3600)
  jwksCache = { kunci: j.keys, sampai: Date.now() + umur * 1000 }
  return j.keys
}

async function periksaGoogle(env, idToken) {
  // mode uji lokal (hanya kalau MODE_UJI=1 di .dev.vars): "uji:<sub>:<email>"
  if (env.MODE_UJI === '1' && typeof idToken === 'string' && idToken.startsWith('uji:')) {
    const [, sub, email] = idToken.split(':')
    return { sub, email, name: email?.split('@')[0] }
  }
  if (!env.GOOGLE_CLIENT_ID) throw new Error('Login Google belum diatur di server.')
  try { return await periksaJwt(env, idToken) } catch { return null }
}

async function periksaJwt(env, idToken) {
  const [h, b, sig] = String(idToken ?? '').split('.')
  if (!h || !b || !sig) return null
  const head = dariJson(unb64u(h))
  if (head.alg !== 'RS256') return null
  const jwk = (await kunciGoogle()).find((k) => k.kid === head.kid)
  if (!jwk) return null
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(sig), enc(`${h}.${b}`)))) return null
  const c = dariJson(unb64u(b))
  const detik = Date.now() / 1000
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(c.iss)) return null
  if (c.aud !== env.GOOGLE_CLIENT_ID || c.exp < detik || c.iat > detik + 300 || !c.sub) return null
  if (c.email && c.email_verified === false) return null
  return c
}

// ── Sesi (ditandatangani kunci server yang sama dengan lisensi) ──────────
async function periksaSesi(env, req) {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    const { publik } = await pasanganKunci(env)
    const key = await crypto.subtle.importKey('jwk', publik, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64u(sig), enc(body)))) return null
    const p = dariJson(unb64u(body))
    if (!p.s || !(p.x > Date.now())) return null
    return p
  } catch { return null }
}

async function baca(req) {
  try { return await req.json() } catch { return {} }
}

// ── Umroh bareng ─────────────────────────────────────────────────────────
const kodeBaru = () => [...crypto.getRandomValues(new Uint8Array(6))].map((x) => HURUF[x % HURUF.length]).join('')
const rapikanKode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').slice(0, 6)

async function grupSaya(env, sub) {
  const a = await env.DB.prepare('SELECT grup FROM anggota WHERE sub = ? ORDER BY bergabung DESC LIMIT 1').bind(sub).first()
  if (!a) return null
  return env.DB.prepare('SELECT * FROM grup WHERE id = ?').bind(a.grup).first()
}

async function infoGrup(env, g, saya) {
  const { results } = await env.DB.prepare('SELECT sub, nama, foto, bergabung FROM anggota WHERE grup = ? ORDER BY bergabung').bind(g.id).all()
  const akhir = await env.DB.prepare('SELECT MAX(seq) AS m FROM riwayat WHERE grup = ?').bind(g.id).first()
  return { id: g.id, kode: g.kode, oleh: g.oleh, anggota: results, maksAnggota: MAKS_ANGGOTA, seq: akhir?.m ?? 0, saya }
}

async function masukGrup(env, g, sesi, b) {
  // satu akun hanya di satu grup
  await env.DB.prepare('DELETE FROM anggota WHERE sub = ? AND grup != ?').bind(sesi.s, g.id).run()
  await env.DB.prepare(
    `INSERT INTO anggota (grup, sub, nama, foto, bergabung) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (grup, sub) DO UPDATE SET nama = ?3, foto = ?4`,
  ).bind(g.id, sesi.s, String(b.nama ?? '').slice(0, 60) || sesi.e || 'Anggota', String(b.foto ?? '').startsWith('https://') ? String(b.foto).slice(0, 500) : null, Date.now()).run()
}

async function grup(req, env, p, sesi, url) {
  if (p === '/grup' && req.method === 'GET') {
    const g = await grupSaya(env, sesi.s)
    return json(req, { grup: g ? await infoGrup(env, g, sesi.s) : null })
  }

  if (p === '/grup' && req.method === 'POST') {
    const b = await baca(req)
    const kunci = formatKunci(rapikanKunci(b.kunci))
    const lis = await env.DB.prepare('SELECT dicabut, maks FROM lisensi WHERE kunci = ?').bind(kunci).first()
    if (!lis || lis.dicabut) return gagal(req, 'Umroh bareng butuh kunci Pro yang aktif.', 403)
    const maksAnggota = Math.max(MAKS_ANGGOTA, maksKunci(lis))
    let g = await env.DB.prepare('SELECT * FROM grup WHERE kunci = ?').bind(kunci).first()
    if (!g) {
      let kode = kodeBaru()
      while (await env.DB.prepare('SELECT 1 FROM grup WHERE kode = ?').bind(kode).first()) kode = kodeBaru()
      g = { id: crypto.randomUUID(), kode, kunci, dibuat: Date.now(), oleh: sesi.s }
      await env.DB.prepare('INSERT OR IGNORE INTO grup (id, kode, kunci, dibuat, oleh) VALUES (?, ?, ?, ?, ?)').bind(g.id, g.kode, g.kunci, g.dibuat, g.oleh).run()
      g = await env.DB.prepare('SELECT * FROM grup WHERE kunci = ?').bind(kunci).first()
    }
    const sudah = await env.DB.prepare('SELECT 1 FROM anggota WHERE grup = ? AND sub = ?').bind(g.id, sesi.s).first()
    if (!sudah) {
      const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM anggota WHERE grup = ?').bind(g.id).first()
      if (n >= maksAnggota) return gagal(req, `Kunci ini sudah dipakai ${maksAnggota} akun untuk Umroh bareng.`, 409)
    }
    await masukGrup(env, g, sesi, b)
    if (!sudah) await catat(env, g.id, sesi.s, null, null, 'grup', 'mulai umroh bareng')
    return json(req, { grup: await infoGrup(env, g, sesi.s), baru: !sudah })
  }

  const g = await grupSaya(env, sesi.s)
  if (!g) return gagal(req, 'Kamu belum masuk grup Umroh bareng.', 404)
  const lisG = await env.DB.prepare('SELECT dicabut FROM lisensi WHERE kunci = ?').bind(g.kunci).first()
  if (!lisG || lisG.dicabut) return gagal(req, 'Kunci Pro untuk grup ini sudah tidak berlaku.', 403)

  if (p === '/grup/saya' && req.method === 'DELETE') {
    await catat(env, g.id, sesi.s, null, null, 'grup', 'keluar dari grup')
    await env.DB.prepare('DELETE FROM anggota WHERE grup = ? AND sub = ?').bind(g.id, sesi.s).run()
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM anggota WHERE grup = ?').bind(g.id).first()
    if (n === 0) {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM rekaman WHERE grup = ?').bind(g.id),
        env.DB.prepare('DELETE FROM riwayat WHERE grup = ?').bind(g.id),
        env.DB.prepare('DELETE FROM grup WHERE id = ?').bind(g.id),
      ])
    }
    return json(req, { ok: true })
  }

  if (p === '/grup/kirim' && req.method === 'POST') {
    const b = await baca(req)
    const xs = Array.isArray(b.perubahan) ? b.perubahan.slice(0, MAKS_KIRIM) : []
    let diterima = 0
    for (const c of xs) {
      if (!TABEL_GRUP.includes(c?.tabel) || typeof c.uid !== 'string' || !c.uid || c.uid.length > 80) continue
      const data = JSON.stringify(c.data ?? null)
      if (data.length > MAKS_REKAMAN) continue
      const t = Number(c.diperbarui) || 0
      const ada = await env.DB.prepare('SELECT diperbarui FROM rekaman WHERE grup = ? AND tabel = ? AND uid = ?').bind(g.id, c.tabel, c.uid).first()
      if (ada && ada.diperbarui >= t) continue // versi di server lebih baru
      const seq = await catat(env, g.id, sesi.s, c.tabel, c.uid, String(c.aksi ?? 'ubah').slice(0, 10), b.awal ? '' : String(c.ringkas ?? 'mengubah data').slice(0, 200))
      await env.DB.prepare(
        `INSERT INTO rekaman (grup, tabel, uid, data, diperbarui, seq, oleh) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT (grup, tabel, uid) DO UPDATE SET data = ?4, diperbarui = ?5, seq = ?6, oleh = ?7`,
      ).bind(g.id, c.tabel, c.uid, data, t, seq, sesi.s).run()
      diterima++
    }
    if (b.awal && diterima) await catat(env, g.id, sesi.s, null, null, 'grup', `membagikan ${diterima} catatan ke grup`)
    const akhir = await env.DB.prepare('SELECT MAX(seq) AS m FROM riwayat WHERE grup = ?').bind(g.id).first()
    return json(req, { diterima, seq: akhir?.m ?? 0 })
  }

  if (p === '/grup/tarik' && req.method === 'GET') {
    const sejak = Number(url.searchParams.get('sejak')) || 0
    const { results } = await env.DB.prepare('SELECT tabel, uid, data, diperbarui, seq, oleh FROM rekaman WHERE grup = ? AND seq > ? ORDER BY seq LIMIT 1000').bind(g.id, sejak).all()
    const akhir = await env.DB.prepare('SELECT MAX(seq) AS m FROM riwayat WHERE grup = ?').bind(g.id).first()
    const seq = results.length === 1000 ? results.at(-1).seq : (akhir?.m ?? 0)
    return json(req, { rekaman: results.map((r) => ({ ...r, data: JSON.parse(r.data) })), seq, lagi: results.length === 1000 })
  }

  if (p === '/grup/riwayat' && req.method === 'GET') {
    const sebelum = Number(url.searchParams.get('sebelum')) || Number.MAX_SAFE_INTEGER
    const { results } = await env.DB.prepare(
      `SELECT r.seq, r.oleh, r.tabel, r.aksi, r.ringkas, r.waktu, a.nama, a.foto FROM riwayat r
       LEFT JOIN anggota a ON a.grup = r.grup AND a.sub = r.oleh
       WHERE r.grup = ? AND r.seq < ? AND r.ringkas != '' ORDER BY r.seq DESC LIMIT 50`,
    ).bind(g.id, sebelum).all()
    return json(req, { riwayat: results, saya: sesi.s })
  }

  return gagal(req, 'Alamat tidak dikenali.', 404)
}

async function catat(env, grupId, oleh, tabel, uid, aksi, ringkas) {
  const r = await env.DB.prepare('INSERT INTO riwayat (grup, oleh, tabel, uid, aksi, ringkas, waktu) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING seq')
    .bind(grupId, oleh, tabel, uid, aksi, ringkas, Date.now()).first()
  return r.seq
}

// ── handler ──────────────────────────────────────────────────────────────
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
    const url = new URL(req.url)
    const p = url.pathname.replace(/\/+$/, '') || '/'
    try {
      await init(env)

      if (p === '/' && req.method === 'GET') return json(req, { ok: true, layanan: 'Lisensi Pejuang Umrah' })

      if (p === '/kunci-publik' && req.method === 'GET') {
        const { publik } = await pasanganKunci(env)
        return json(req, { jwk: { kty: publik.kty, crv: publik.crv, x: publik.x, y: publik.y } })
      }

      if (p === '/aktivasi' && req.method === 'POST') {
        const b = await baca(req)
        const raw = rapikanKunci(b.kunci)
        if (raw.length !== 12) return gagal(req, 'Kunci lisensi tidak lengkap. Formatnya seperti PUM-ABCD-EFGH-JKLM.', 400)
        if (!validPerangkat(b.perangkat)) return gagal(req, 'Data perangkat tidak dikenali. Muat ulang aplikasi lalu coba lagi.', 400)
        const kunci = formatKunci(raw)
        const sesi = await periksaSesi(env, req)
        const akun = sesi?.s ?? null
        const lis = await env.DB.prepare('SELECT * FROM lisensi WHERE kunci = ?').bind(kunci).first()
        if (!lis) return gagal(req, 'Kunci lisensi tidak ditemukan. Periksa lagi huruf dan angkanya.', 404)
        if (lis.dicabut) return gagal(req, 'Kunci lisensi ini sudah tidak berlaku. Hubungi tim Pejuang Umrah.', 403)
        const sekarang = Date.now()
        const ada = await env.DB.prepare('SELECT 1 FROM perangkat WHERE kunci = ? AND perangkat = ? AND aktif = 1').bind(kunci, b.perangkat).first()
        if (!ada) {
          const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM perangkat WHERE kunci = ? AND aktif = 1').bind(kunci).first()
          // HP yang dulu diaktifkan dengan akun Google yang sama (mis. aplikasi dipasang ulang) dipindah ke HP ini
          const maks = maksKunci(lis)
          if (n >= maks && akun) {
            await env.DB.prepare('UPDATE perangkat SET aktif = 0 WHERE kunci = ? AND akun = ? AND aktif = 1').bind(kunci, akun).run()
          }
          const { n: sisa } = await env.DB.prepare('SELECT COUNT(*) AS n FROM perangkat WHERE kunci = ? AND aktif = 1').bind(kunci).first()
          if (sisa >= maks) return gagal(req, `Kunci ini sudah dipakai di ${maks} perangkat. Lepaskan dari HP lama lewat Pengaturan, atau hubungi tim Pejuang Umrah.`, 409)
        }
        await env.DB.prepare(
          `INSERT INTO perangkat (kunci, perangkat, nama, aktif, terakhir, akun) VALUES (?1, ?2, ?3, 1, ?4, ?5)
           ON CONFLICT (kunci, perangkat) DO UPDATE SET aktif = 1, terakhir = ?4, nama = COALESCE(?3, nama), akun = COALESCE(?5, akun)`,
        ).bind(kunci, b.perangkat, String(b.namaPerangkat ?? '').slice(0, 60) || null, sekarang, akun).run()
        const token = await tandaTangan(env, { k: kunci, d: b.perangkat, n: lis.nama, t: sekarang })
        return json(req, { token, kunci, nama: lis.nama })
      }

      if (p === '/cek' && req.method === 'POST') {
        const b = await baca(req)
        const kunci = formatKunci(rapikanKunci(b.kunci))
        const lis = await env.DB.prepare('SELECT dicabut FROM lisensi WHERE kunci = ?').bind(kunci).first()
        if (!lis || lis.dicabut) return json(req, { status: 'dicabut' })
        const hp = validPerangkat(b.perangkat) && (await env.DB.prepare('SELECT 1 FROM perangkat WHERE kunci = ? AND perangkat = ? AND aktif = 1').bind(kunci, b.perangkat).first())
        if (!hp) return json(req, { status: 'tidak-terdaftar' })
        await env.DB.prepare('UPDATE perangkat SET terakhir = ? WHERE kunci = ? AND perangkat = ?').bind(Date.now(), kunci, b.perangkat).run()
        return json(req, { status: 'aktif' })
      }

      if (p === '/konten' && req.method === 'GET') {
        let r = await env.DB.prepare('SELECT data, versi FROM konten WHERE id = 1').first()
        if (!r) {
          // migrasi sekali: konten dari repo GitHub jadi versi 1 di D1
          await env.DB.prepare('INSERT OR IGNORE INTO konten (id, data, versi, diubah) VALUES (1, ?, 1, ?)').bind(JSON.stringify(kontenAwal), Date.now()).run()
          r = await env.DB.prepare('SELECT data, versi FROM konten WHERE id = 1').first()
        }
        return new Response(JSON.stringify({ data: r ? JSON.parse(r.data) : null, versi: r?.versi ?? 0 }), {
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', ...cors(req) },
        })
      }

      if (p.startsWith('/foto/') && req.method === 'GET') {
        const r = await env.DB.prepare('SELECT tipe, isi FROM foto WHERE nama = ?').bind(p.slice(6)).first()
        if (!r) return new Response('Foto tidak ditemukan', { status: 404, headers: cors(req) })
        const bin = Uint8Array.from(atob(r.isi), (c) => c.charCodeAt(0))
        return new Response(bin, { headers: { 'Content-Type': r.tipe, 'Cache-Control': 'public, max-age=31536000, immutable', ...cors(req) } })
      }

      if (p === '/usulan' && req.method === 'POST') {
        const b = await baca(req)
        const u = b.usulan
        const isi = JSON.stringify(u ?? null)
        if (!u || !['tambah', 'ubah', 'hapus'].includes(u.aksi) || !['ibadah', 'tempat', 'tips', 'perlengkapan'].includes(u.jenis)) return gagal(req, 'Format usulan tidak dikenali.', 400)
        if (isi.length > MAKS_USULAN) return gagal(req, 'Usulan terlalu panjang.', 413)
        const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM usulan WHERE status = 'baru'").first()
        if (n >= MAKS_USULAN_ANTRE) return gagal(req, 'Antrean usulan sedang penuh. Coba lagi nanti.', 429)
        await env.DB.prepare('INSERT INTO usulan (isi, dari, dibuat) VALUES (?, ?, ?)').bind(isi, String(b.dari ?? '').trim().slice(0, 60) || null, Date.now()).run()
        return json(req, { ok: true }, 201)
      }

      if (p === '/beli' && req.method === 'POST') {
        if (!env.BORDERPAY_KEY) return gagal(req, 'Pembayaran online belum aktif.', 503)
        const b = await baca(req)
        const nama = String(b.nama ?? '').trim().slice(0, 80)
        let wa = String(b.wa ?? '').replace(/\D/g, '')
        if (wa.startsWith('0')) wa = '62' + wa.slice(1)
        if (!nama) return gagal(req, 'Isi namamu dulu.', 400)
        if (!/^62\d{8,13}$/.test(wa)) return gagal(req, 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.', 400)
        const jumlah = Math.round(Number(b.jumlah) || 1)
        if (jumlah !== 1 && !(jumlah >= MIN_GRUP && jumlah <= MAKS_GRUP)) return gagal(req, `Paket grup minimal ${MIN_GRUP} lisensi (maks ${MAKS_GRUP}).`, 400)
        const harga = jumlah === 1 ? Math.round(Number(env.HARGA_LISENSI) || HARGA_LISENSI) : jumlah * Math.round(Number(env.HARGA_GRUP) || HARGA_GRUP)
        // tagihan yang masih berjalan untuk nomor & jumlah yang sama dipakai ulang (tidak dobel tagihan)
        const lama = await env.DB.prepare("SELECT ref, pay_url FROM pesanan WHERE wa = ? AND COALESCE(jumlah, 1) = ? AND status = 'pending' AND dibuat > ? ORDER BY dibuat DESC").bind(wa, jumlah, Date.now() - 50 * 60_000).first()
        if (lama?.pay_url) return json(req, { ref: lama.ref, pay_url: lama.pay_url })
        const ref = `PUM-${Date.now().toString(36)}-${b64u(crypto.getRandomValues(new Uint8Array(9))).replace(/[^A-Za-z0-9]/g, 'x')}`
        const asal = ASAL.includes(req.headers.get('Origin') ?? '') && req.headers.get('Origin')?.startsWith('https://') ? req.headers.get('Origin') : ASAL[0]
        let bayar
        try {
          bayar = await borderpay(env, '/payments', { method: 'POST', body: JSON.stringify({ amount: harga, reference_id: ref, return_url: `${asal}/?bayar=${ref}` }) })
        } catch (e) { return gagal(req, `Tagihan belum bisa dibuat: ${e.message}`, 502) }
        await env.DB.prepare("INSERT INTO pesanan (ref, nama, wa, harga, status, pay_url, dibuat, jumlah) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)").bind(ref, nama, wa, harga, bayar.pay_url, Date.now(), jumlah).run()
        return json(req, { ref, pay_url: bayar.pay_url }, 201)
      }

      if (p.startsWith('/beli/') && req.method === 'GET') {
        const ps = await cekPesanan(env, p.slice(6))
        if (!ps) return gagal(req, 'Pesanan tidak ditemukan.', 404)
        return json(req, { status: ps.kunci ? 'paid' : ps.status, kunci: ps.kunci ?? null, kunciSemua: ps.kunci_semua ? JSON.parse(ps.kunci_semua) : ps.kunci ? [ps.kunci] : [] })
      }

      if (p === '/borderpay/webhook' && req.method === 'POST') {
        if (!env.BORDERPAY_TOKEN || req.headers.get('x-borderpay-token') !== env.BORDERPAY_TOKEN) return new Response('token salah', { status: 401 })
        const b = await req.json().catch(() => ({}))
        const ref = b?.data?.reference_id
        // status dikonfirmasi ulang ke API BorderPay, bukan hanya percaya isi webhook
        if (ref && b?.data?.status === 'paid') await cekPesanan(env, ref)
        else if (ref && b?.data?.status) await env.DB.prepare("UPDATE pesanan SET status = ? WHERE ref = ? AND kunci IS NULL AND status != 'proses'").bind(String(b.data.status), ref).run()
        return new Response('ok')
      }

      if (p === '/akun/masuk' && req.method === 'POST') {
        const b = await baca(req)
        let g
        try { g = await periksaGoogle(env, b.idToken) } catch (e) { return gagal(req, e.message, 503) }
        if (!g) return gagal(req, 'Login Google tidak valid. Coba masuk lagi.', 401)
        const sekarang = Date.now()
        await env.DB.prepare(
          `INSERT INTO akun (sub, email, nama, dibuat, terakhir) VALUES (?1, ?2, ?3, ?4, ?4)
           ON CONFLICT (sub) DO UPDATE SET email = ?2, nama = ?3, terakhir = ?4`,
        ).bind(g.sub, g.email ?? null, g.name ?? null, sekarang).run()
        const sesi = await tandaTangan(env, { s: g.sub, e: g.email ?? '', x: sekarang + SESI_HARI * 864e5 })
        return json(req, { sesi, email: g.email ?? '', nama: g.name ?? '', foto: typeof g.picture === 'string' && g.picture.startsWith('https://') ? g.picture : '' })
      }

      if (p === '/grup' || p.startsWith('/grup/')) {
        const sesi = await periksaSesi(env, req)
        if (!sesi) return gagal(req, 'Sesi habis. Masuk lagi dengan Google.', 401)
        return await grup(req, env, p, sesi, url)
      }

      if (p === '/cadangan' || p === '/akun') {
        const sesi = await periksaSesi(env, req)
        if (!sesi) return gagal(req, 'Sesi habis. Masuk lagi dengan Google.', 401)
        if (p === '/cadangan' && req.method === 'GET') {
          const r = await env.DB.prepare('SELECT data, diperbarui FROM cadangan WHERE sub = ?').bind(sesi.s).first()
          return json(req, { data: r?.data ?? null, diperbarui: r?.diperbarui ?? 0 })
        }
        if (p === '/cadangan' && req.method === 'PUT') {
          const b = await baca(req)
          if (typeof b.data !== 'string' || !b.data) return gagal(req, 'Data cadangan kosong.', 400)
          if (b.data.length > MAKS_CADANGAN) return gagal(req, 'Data terlalu besar untuk dicadangkan.', 413)
          const t = Date.now()
          await env.DB.prepare(
            `INSERT INTO cadangan (sub, data, diperbarui, ukuran) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (sub) DO UPDATE SET data = ?2, diperbarui = ?3, ukuran = ?4`,
          ).bind(sesi.s, b.data, t, b.data.length).run()
          return json(req, { ok: true, diperbarui: t })
        }
        if (p === '/akun' && req.method === 'DELETE') {
          await env.DB.batch([
            env.DB.prepare('DELETE FROM cadangan WHERE sub = ?').bind(sesi.s),
            env.DB.prepare('DELETE FROM anggota WHERE sub = ?').bind(sesi.s),
            env.DB.prepare('DELETE FROM akun WHERE sub = ?').bind(sesi.s),
            env.DB.prepare('UPDATE perangkat SET akun = NULL WHERE akun = ?').bind(sesi.s),
          ])
          return json(req, { ok: true })
        }
      }

      if (p === '/lepas' && req.method === 'POST') {
        // pengguna melepas lisensi dari HP-nya sendiri (misalnya mau ganti HP)
        const b = await baca(req)
        const kunci = formatKunci(rapikanKunci(b.kunci))
        if (validPerangkat(b.perangkat)) await env.DB.prepare('UPDATE perangkat SET aktif = 0 WHERE kunci = ? AND perangkat = ?').bind(kunci, b.perangkat).run()
        return json(req, { ok: true })
      }

      if (p.startsWith('/admin/')) {
        const auth = req.headers.get('Authorization') ?? ''
        if (!env.ADMIN_KUNCI || auth !== `Bearer ${env.ADMIN_KUNCI}`) return gagal(req, 'Kunci admin salah.', 401)

        if (p === '/admin/cek') return json(req, { ok: true })
        if (p === '/admin/konten' && req.method === 'PUT') {
          const b = await baca(req)
          const d = b.data
          if (!d || !Array.isArray(d.ibadah) || !Array.isArray(d.tempat) || !Array.isArray(d.tips) || !Array.isArray(d.kategoriIbadah)) return gagal(req, 'Struktur konten rusak.', 400)
          const teks = JSON.stringify(d)
          if (teks.length > MAKS_KONTEN) return gagal(req, 'Konten terlalu besar. Kurangi teks yang sangat panjang.', 413)
          const lama = await env.DB.prepare('SELECT versi FROM konten WHERE id = 1').first()
          const versi = lama?.versi ?? 0
          if (Number(b.versiDasar) !== versi) return gagal(req, 'Ada admin lain yang baru saja menerbitkan perubahan. Muat ulang dulu untuk mengambil versi terbaru.', 409)
          const baru = versi + 1
          await env.DB.prepare('INSERT INTO konten (id, data, versi, diubah) VALUES (1, ?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET data = ?1, versi = ?2, diubah = ?3')
            .bind(teks, baru, Date.now()).run()
          return json(req, { ok: true, versi: baru })
        }
        if (p === '/admin/foto' && req.method === 'POST') {
          const tipe = (req.headers.get('Content-Type') ?? '').split(';')[0].trim()
          if (!TIPE_FOTO[tipe]) return gagal(req, 'Pilih file foto (JPG, PNG, atau WEBP).', 400)
          const buf = new Uint8Array(await req.arrayBuffer())
          if (!buf.length) return gagal(req, 'File foto kosong.', 400)
          if (buf.length > MAKS_FOTO) return gagal(req, 'Foto terlalu besar. Pilih foto lain yang lebih kecil.', 413)
          let bin = ''
          for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
          const dasar = String(url.searchParams.get('nama') ?? 'foto').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto'
          const nama = `${dasar}-${Date.now().toString(36)}${b64u(crypto.getRandomValues(new Uint8Array(3)))}.${TIPE_FOTO[tipe]}`.replace(/_/g, 'x')
          await env.DB.prepare('INSERT INTO foto (nama, tipe, isi, ukuran, dibuat) VALUES (?, ?, ?, ?, ?)').bind(nama, tipe, btoa(bin), buf.length, Date.now()).run()
          return json(req, { url: `${url.origin}/foto/${nama}` }, 201)
        }
        if (p === '/admin/usulan' && req.method === 'GET') {
          const { results } = await env.DB.prepare("SELECT id, isi, dari, dibuat FROM usulan WHERE status = 'baru' ORDER BY dibuat").all()
          return json(req, { usulan: results.map((r) => ({ id: r.id, dari: r.dari, dibuat: r.dibuat, usulan: JSON.parse(r.isi) })) })
        }
        if (p === '/admin/usulan/tandai' && req.method === 'POST') {
          const b = await baca(req)
          if (!['diterima', 'ditolak'].includes(b.status)) return gagal(req, 'Status tidak dikenali.', 400)
          await env.DB.prepare('UPDATE usulan SET status = ? WHERE id = ?').bind(b.status, Number(b.id)).run()
          return json(req, { ok: true })
        }

        if (p === '/admin/lisensi' && req.method === 'GET') {
          const { results: lis } = await env.DB.prepare('SELECT * FROM lisensi ORDER BY dibuat DESC').all()
          const { results: hp } = await env.DB.prepare('SELECT * FROM perangkat WHERE aktif = 1 ORDER BY terakhir DESC').all()
          return json(req, { lisensi: lis.map((l) => ({ ...l, maks: maksKunci(l), perangkat: hp.filter((h) => h.kunci === l.kunci) })), maksHp: MAKS_HP, batasMaks: BATAS_MAKS })
        }
        if (p === '/admin/lisensi' && req.method === 'POST') {
          const b = await baca(req)
          const nama = String(b.nama ?? '').trim().slice(0, 80)
          if (!nama) return gagal(req, 'Nama pembeli wajib diisi.', 400)
          let kunci = kunciBaru()
          while (await env.DB.prepare('SELECT 1 FROM lisensi WHERE kunci = ?').bind(kunci).first()) kunci = kunciBaru()
          const maks = Math.min(BATAS_MAKS, Math.max(1, Math.round(Number(b.maks) || MAKS_HP)))
          await env.DB.prepare('INSERT INTO lisensi (kunci, nama, kontak, catatan, dibuat, maks) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(kunci, nama, String(b.kontak ?? '').trim().slice(0, 80) || null, String(b.catatan ?? '').trim().slice(0, 200) || null, Date.now(), maks).run()
          return json(req, { kunci, nama, maks }, 201)
        }
        const b = await baca(req)
        const kunci = formatKunci(rapikanKunci(b.kunci))
        if (p === '/admin/cabut') {
          await env.DB.prepare('UPDATE lisensi SET dicabut = ?, alasan = ? WHERE kunci = ?').bind(Date.now(), String(b.alasan ?? '').slice(0, 200) || null, kunci).run()
          return json(req, { ok: true })
        }
        if (p === '/admin/maks') {
          const maks = Math.round(Number(b.maks))
          if (!(maks >= 1 && maks <= BATAS_MAKS)) return gagal(req, `Maks perangkat harus 1 sampai ${BATAS_MAKS}.`, 400)
          await env.DB.prepare('UPDATE lisensi SET maks = ? WHERE kunci = ?').bind(maks, kunci).run()
          // perangkat yang sudah aktif tidak diputus; batas baru berlaku untuk aktivasi berikutnya
          return json(req, { ok: true, maks })
        }
        if (p === '/admin/pulihkan') {
          await env.DB.prepare('UPDATE lisensi SET dicabut = NULL, alasan = NULL WHERE kunci = ?').bind(kunci).run()
          return json(req, { ok: true })
        }
        if (p === '/admin/lepas') {
          await env.DB.prepare('UPDATE perangkat SET aktif = 0 WHERE kunci = ? AND perangkat = ?').bind(kunci, String(b.perangkat ?? '')).run()
          return json(req, { ok: true })
        }
      }
      return gagal(req, 'Alamat tidak dikenali.', 404)
    } catch (e) {
      console.error(e)
      return gagal(req, 'Server lisensi sedang bermasalah. Coba lagi sebentar lagi.', 500)
    }
  },
}
