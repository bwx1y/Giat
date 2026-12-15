# Bahan Manual Book — Aplikasi GIAT (giat-application.my.id)

> Dokumen hasil analisis source code (routes, controllers/handlers, views, models/SQL) yang dicocokkan dengan tampilan website yang sudah di-deploy di `https://giat-application.my.id/`.
> **Catatan penting:** Di project ini **tidak ada role Super Admin** sebagai data. Enum role di database hanya `('Admin', 'Member')`. Label "Super Admin Portal" di sidebar hanyalah nama tampilan untuk user Admin global.

---

## 1. Akses Awal & Manajemen Akun

| Pertanyaan | Jawaban sesuai kode |
|---|---|
| Link akses | `https://giat-application.my.id/` → menampilkan halaman **Login GIAT** ("Multi-Event & Smart Attendance System") |
| Register mandiri | **Tidak ada.** Tidak ada route/halaman register. Akun **hanya dibuatkan oleh Admin (global)** lewat menu **Anggota → tombol "Tambah Anggota"** |
| Kolom Login | **Username** dan **Password** (+ CSRF token tersembunyi). Tombol: **"Masuk ke Sistem"**. Ada ikon mata untuk tampilkan/sembunyikan password. Tidak ada kolom email/role di form login |
| Lupa Password | **Tidak ada** fitur lupa/reset password |
| Ubah Profil sendiri | **Tidak ada.** Anggota tidak bisa mengubah nama/email sendiri; hanya Admin melalui **"Edit Anggota"** |
| Ganti Password sendiri | **Tidak ada.** Password hanya diubah Admin melalui kolom **"Password Baru (opsional)"** di modal Edit Anggota |

### Pembuatan akun oleh Admin — modal "Tambah Anggota Baru"

Sumber: `public/components/modals/modal-add-member.php` → `POST /admin/users/create_handler`

| Kolom | Wajib | Keterangan |
|---|---|---|
| Nama Lengkap | ✅ | min. 3, maks. 255 karakter |
| Username | ✅ | min. 3, maks. 100 karakter, unik |
| Email | ✅ | maks. 255 karakter, format email valid, unik |
| Password | ✅ | min. 6 karakter |
| Role | ✅ | dropdown: **Member** / **Admin** |

Tombol: **"Tambah Anggota"** / **"Batal"**.

---

## 2. Alur Penggunaan Detail per Role

### 2.1 Role yang benar-benar ada di sistem

Enum di database (`schema/ddl.sql`): `CREATE TYPE user_role AS ENUM ('Admin', 'Member')`. **Tidak ada Super Admin di data.** Yang tampak "Super Admin Portal" di sidebar hanyalah label UI untuk user dengan `users.role = 'Admin'` global (`public/assets/js/app.js:6`). Efektif ada 3 jenis akses:

| Akses | Sumber di kode | Judul sidebar |
|---|---|---|
| **Admin (global)** | `users.role = 'Admin'` | "Super Admin Portal" |
| **Admin / PIC event** | `users.role = 'Member'` **dan** `user_events.role = 'Admin'` pada suatu event | "Admin / PIC Portal" |
| **Anggota** | `users.role = 'Member'`, bukan PIC | "Member Portal" |

### 2.2 Menu per role (dari `navConfig`, `public/assets/js/state.js:21`)

| Admin global | Admin/PIC event | Anggota |
|---|---|---|
| Dashboard | Dashboard ("Event & Sub Event yang Saya Kelola") | Dashboard |
| Anggota (`/users`) | Event Saya (`/event`) | Event Saya (`/event`) |
| Event (`/event`, judul "Daftar Event Utama") | Rekap Absensi (`/absensi`) | Riwayat (`/riwayat`) |
| Absensi (`/absensi`, "Rekap Seluruh Absensi") | Riwayat (`/riwayat`) | — |
| Statistik (`/statistik`) | — | — |

Semua role punya tombol **"Keluar"** di bawah sidebar.

> Catatan: `/absensi` ditolak **403 Forbidden** bagi Anggota biasa — hanya Admin global dan PIC event.

### 2.3 Langkah demi langkah fitur utama

#### A. Admin global — membuat Event Utama

1. Sidebar → **Event** (atau **Dashboard** → tombol **"Buat Event Utama"** di kartu *"Event Utama & Ringkasan Sub Event"*).
2. Modal **"Buat Event Utama Baru"** terbuka.
3. Isi kolom:

   | Kolom | Wajib |
   |---|---|
   | Nama Event Utama | ✅ |
   | Tanggal Mulai | ✅ (date picker Flatpickr) |
   | Tanggal Selesai | ✅ |
   | Lokasi Event | — |
   | Deskripsi Event | — |

4. Klik **"Simpan Event Utama"**. Toast: *"Event Utama berhasil dibuat!"*.

#### B. Admin global — manajemen Anggota

1. Sidebar → **Anggota** → halaman **"Manajemen Anggota"**.
2. Pencarian: kolom **"Cari nama atau username…"** + tombol **"Cari"**; filter **Role** (hanya pilihan *Member*; Admin global difilter keluar dari daftar); tombol **"Reset"**.
3. Tabel kolom: ID, Nama Anggota, Username, Email, Role, Hadir, Absen, Total Point, Status, **Aksi** (Edit / Hapus). Judul kartu halaman: **"Manajemen Anggota"**.
4. **Tambah Anggota** → modal **"Tambah Anggota Baru"**; **Edit Anggota** → modal **"Edit Anggota"** (kolom: Nama Lengkap, Email, Username — terkunci/disabled, Role, **Password Baru (opsional)**), tombol **"Simpan Perubahan"** / **"Batal"**; hapus via modal konfirmasi.

#### C. Admin/PIC — membuat Sub Event

1. Sidebar → **Event Saya** atau **Dashboard** → buka Event Utama → halaman **Detail Event**.
2. Tombol **"Tambah Sub Event"** (hanya tampil untuk PIC event tersebut) → modal **"Tambah Sub Event"**.
3. Isi kolom:

   | Kolom | Wajib |
   |---|---|
   | Nama Sub Event | ✅ (maks. 255 karakter) |
   | Mulai | ✅ (datetime-local) |
   | Selesai | ✅ (datetime-local) |
   | Lokasi / Ruangan | — |

4. Klik **"Simpan Sub Event"**.

#### D. Admin/PIC — menambah peserta ke event

1. Detail Event → tombol **"Tambah Peserta"** → modal **"Tambah Peserta ke Event"**.
2. Panel dua kolom: **"Daftar Anggota Tersedia"** (kolom **Pilih** / **Nama Anggota**, dengan kolom **"Cari Anggota"** dan tombol **"Pilih Semua"** / **"Kosongkan"**) dan **"Peserta Dipilih"** — di panel kanan, dropdown **Role** per peserta: **Member** / **PIC** (pilihan *PIC* = `user_events.role = 'Admin'`, inilah yang menetapkan PIC event).
3. Tombol **"Tambah Peserta"** / **"Batal"**.

#### E. Admin/PIC — membuka sesi presensi & Generate QR

1. Buka Sub Event (halaman **"Detail Sub Event & Absensi"**).
2. Klik tombol **"Generate QR Absensi"** → modal **"QR Code Absensi Sub Event"** menampilkan QR + status *"QR aktif. Kode berganti otomatis setelah presensi berhasil atau masa berlakunya habis."*
3. Layar PIC melakukan polling tiap 1 detik ke server; QR berganti otomatis ketika token kedaluwarsa atau sudah dikonsumsi. Tombol **"Selesai"** untuk menutup.
4. Presensi manual: di tabel **"Daftar Kehadiran Peserta Sub Event"** (kolom: Nama Peserta, Divisi, Status Kehadiran, Waktu Absen, Metode, Point Didapat, Aksi/Koreksi) klik **"Absen Manual"** (+3) atau **"Koreksi (Batal)"** (menghapus catatan → -1). Keduanya hanya bisa dilakukan **selama jendela waktu sub event berjalan** (`canPerformSubEventAttendance`, `public/assets/js/pages/event-detail.js:760`).
5. Pencarian peserta: kolom **"Cari peserta…"** + tombol **"Cari"** / **"Reset"**.

#### F. Anggota — scan QR presensi

1. Tombol **"Scan QR"** (FAB qrcode) di Dashboard, atau tombol **"Scan QR Absensi"** di halaman Sub Event → modal **"Scan QR Absensi Sub Event"** membuka kamera ("Arahkan kamera ke QR Code Sub Event").
2. QR terbaca → status *"Memverifikasi QR..."* → server mengirim **kode OTP 5 angka ke email** anggota → modal **"Verifikasi OTP Absensi"**.
3. Masukkan 5 digit di kotak OTP. Info: *"Kode OTP telah dikirim ke \<email\>"*, *"Berlaku selama 02:00"*. Tombol **"Kirim OTP"** / **"Batal"**.
4. Berhasil → toast presensi tercatat, metode **Qr**. (Tanpa OTP terverifikasi, QR **tidak** dikonsumsi — anggota lain masih bisa memakai QR yang sama.)

#### G. Anggota — Dashboard & Riwayat

1. Dashboard menampilkan kartu: **Total Point Saya**, **Sub Event Hadir**, **Tidak Hadir**, **Tingkat Kehadiran (%)**; tombol **"Muat Ulang Data"** (men-REFRESH materialized view statistik), link **"Lihat Riwayat Lengkap"**, dan bagian **"Daftar Event & Progres Sub Event"** (status per sub event: Hadir / Upcoming / Tidak Hadir).
2. **Riwayat** → tabel **"Riwayat Kehadiran Sub Event Saya"**: kolom Event Utama, Sub Event, Tanggal, Status (badge Hijau *Hadir* / Merah *Tidak Hadir*), Metode (QR/MANUALLY), Point (+3 / -1), dengan paginasi.

#### H. Admin/PIC & Admin global — Rekap Absensi

1. Sidebar → **Absensi** → **"Rekap Seluruh Absensi Sub Event"**.
2. Filter: **"Cari nama anggota…"**, dropdown **Event Utama**, dropdown **Status** (*Hadir (+3)* / *Tidak Hadir (-1)*), tombol **"Cari"** / **"Reset"**.
3. Kolom: Nama Anggota, Event Utama, Sub Event, Tanggal, Status, Metode, Point, **Aksi Koreksi**.

#### I. Admin global — Leaderboard & Statistik

- Dashboard kartu **"Leaderboard Keaktifan Anggota"** — Top 5 (Hadir/Absen per sesi + point), subtitle *"Perhitungan point (+3 Hadir, -1 Absen per Sub Event)"*, link **"Lihat Semua"**. Card **"Tren Kehadiran Sub Event (6 Bulan)"**. Tabel **"Event Utama & Ringkasan Sub Event"** dengan pencarian + filter status (*Not started* / *in progress* / *Done*).
- **Statistik**: 4 grafik — *Tingkat Kehadiran Per Bulan (%)*, *Top 5 Anggota Paling Aktif (Point)*, *Rata-rata Kehadiran per Event Utama (%)*, *Distribusi Kehadiran per Divisi* (isi "Divisi" = PIC vs Anggota, bukan divisi organisasi).

---

## 3. Aturan Sistem (Business Rules) sesuai Kode

### 3.1 Perhitungan poin

| Keadaan | Poin | Sumber |
|---|---|---|
| Hadir (presensi tercatat, QR atau Manual) | **+3** | `vw_user_attendance_history`, `mv_user_dashboard_member` |
| Tidak hadir — sub event sudah lewat `end_date` tanpa presensi | **-1** | `vw_user_event_progress: point_obtained = -1` |
| Sub event belum mulai / berlangsung (Upcoming) | **0** | `vw_user_event_progress` |

**Kapan -1 "dijalankan":** tidak ada job pengurangan eksplisit — poin adalah **fungsi waktu yang dihitung ulang oleh view**. Secara teknis:

- `mv_user_dashboard_member` (Total Point, Hadir, Absen, %) di-refresh **per jam oleh `pg_cron`** bila tersedia (`schema/ddl.sql` bagian 7), atau
- saat Anggota menekan **"Muat Ulang Data"** di Dashboard (`POST /dashboard` → `REFRESH MATERIALIZED VIEW CONCURRENTLY mv_user_dashboard_member`, `public/dashboard/index.php`).

Jadi nilai -1 baru tampil setelah refresh matview/penjadwal, meski kebenarannya langsung dihitung di view `vw_user_event_progress` dan `vw_absent`.

### 3.2 Status kehadiran

Hanya dua status riil:

- **Hadir (Present)**
- **Tidak Hadir (Absent)**

ditambah status tampilan **Upcoming** untuk sesi yang belum terjadi.

Metode presensi (enum `attendance_method`): **Qr** dan **Manually**.

**Tidak ada status Izin/Sakit di kode.**

Sub event juga punya status jadwal yang dihitung dinamis dari tanggal: `Not started` / `in progress` / `Done` (`public/components/schedule-status-helper.php`).

### 3.3 Cara kerja QR Code

```mermaid
sequenceDiagram
  participant PIC
  participant Server
  participant Member
  PIC->>Server: GET /member/event/{ev}/meeting/{mt}/qr (polling 1 dtk)
  Server-->>PIC: Token JWT HS256 aktif (claim ev, mt, iat, exp)
  PIC->>Member: Tayangkan QR di layar
  Member->>Server: POST qr {code: token}
  Server->>Server: Verifikasi tanda tangan + exp (grace 30 dtk) + kecocokan ev/mt
  Server-->>Member: pending_verification → OTP 5 digit ke email (berlaku 120 dtk)
  Member->>Server: POST qr {otp: 5 digit}
  Server->>Server: INSERT user_meetings (method Qr) + tandai token terpakai
  Server-->>Member: 201 Presensi berhasil diverifikasi
  Server-->>PIC: QR berganti (token lama dikonsumsi)
```

- **Dinamis & berbatas waktu**: token JWT HS256, `exp = iat + QR_TOKEN_TTL` (`.env`, default **300 detik**), toleransi pemindaian **30 detik** (`qr_token_grace()`).
- Satu token aktif per meeting (`data/qr_<meeting_id>.txt`); diterbitkan ulang otomatis bila kosong/terpakai/kedaluwarsa.
- **Sekali pakai, tapi tertunda**: token hanya ditandai terpakai di `data/used_codes.txt` **setelah OTP terverifikasi** — jadi banyak anggota bisa memakai QR yang sama sebelum presensi masing-masing tercatat.
- OTP 5 digit dikirim via SMTP (`config/mail.php`, pengirim default "GIAT Smart Multi-Event").

### 3.4 Sertifikat

**Tidak ada implementasi klaim sertifikat di kode.** Tidak ada menu, endpoint, maupun syarat poin/persentase untuk sertifikat. README (fitur "Integrasi Syarat Sertifikat") menyebut akumulasi poin dijadikan syarat klaim di akhir periode, tetapi di aplikasi hanya tersedia angka **Total Point Saya** dan **Tingkat Kehadiran** sebagai bahan penilaian manual.

> Saran redaksi manual book: tulis sebagai "poin menjadi acuan keaktifan untuk sertifikat (diproses di luar aplikasi)".

### 3.5 Export data

**Tidak ada** fitur export PDF/Excel/CSV di seluruh kode. Rekap hanya dapat dilihat di layar dengan filter dan paginasi.

---

## 4. Validasi & Pesan Error (bahan Troubleshooting)

### 4.1 Login (`public/login_handler.php`, `config/validation.php`)

| Pesan | Penyebab |
|---|---|
| `Username atau password salah.` | Kredensial salah |
| `Akun dinonaktifkan.` | Kolom `active = false` |
| `Too many login attempts. Please try again later.` | Rate limit: **5 percobaan / 60 detik** per IP+username (HTTP 429) |
| `Field username wajib diisi.` / `Field password wajib diisi.` | Form kosong |
| `Token CSRF tidak valid atau sudah kadaluarsa.` | Sesi/timeout form |
| Redirect `?error=Login is required` | Membuka halaman terproteksi tanpa login |

### 4.2 Scan QR / OTP (`public/member/event/[id]/meeting/[meeting_id]/qr.php`)

| Pesan | Penyebab |
|---|---|
| `Kode QR tidak valid atau sudah kedaluwarsa` | Tanda tangan/exp gagal (token > TTL, TTL berganti, atau JWT_SECRET berubah) |
| `Kode QR tidak valid atau sudah digunakan` | Token bukan yang aktif / sudah di `used_codes.txt` |
| `Anda tidak terdaftar pada event ini` | Bukan peserta event (tidak ada `user_events` aktif) |
| `Hanya anggota yang dapat melakukan presensi` | PIC/Admin mencoba scan |
| `Anda sudah tercatat presensi pada meeting ini` | Duplikat presensi (HTTP 409) |
| `Belum ada sesi scan QR aktif. Silakan scan QR terlebih dahulu` | Submit OTP tanpa sesi scan |
| `Kode verifikasi harus terdiri dari 5 angka` | Format OTP salah |
| `Kode verifikasi sudah kedaluwarsa. Silakan scan QR ulang` | OTP > 120 detik |
| `Kode verifikasi 5 angka tidak sesuai. Silakan cek kembali email Anda` | OTP salah (HTTP 422) |
| `Gagal mengirim kode verifikasi ke email: …` | SMTP down/konfigurasi salah |

Pesan di sisi kamera anggota (`public/assets/js/pages/user.js`):

- `QR tidak dikenali. Arahkan kamera ke QR absensi GIAT.`
- `QR sudah kedaluwarsa. Minta PIC menampilkan QR terbaru.`
- `QR belum terdeteksi. Dekatkan kamera (±15 cm), pastikan layar terang, dan tahan stabil.`
- `Server tidak merespons. Periksa koneksi lalu coba lagi.`

### 4.3 Presensi manual & jadwal

- `Belum saatnya absen. Sub event belum dimulai, … belum dapat dilakukan.`
- `Sub event sudah lewat. … tidak dapat dilakukan.`
(gate waktu di `public/assets/js/pages/event-detail.js:760`)

### 4.4 Input data & otorisasi

- `Field <nama> wajib diisi.`
- `Field <nama> minimal 6 karakter.` (password)
- `Field <nama> harus berupa email yang valid.`
- `Field <nama> maksimal N karakter.`
- `Username sudah digunakan oleh akun lain.` (create anggota)
- `Email sudah digunakan oleh akun lain.` (create anggota)
- `Akses ditolak: Hanya Admin yang dapat menambahkan pengguna`
- HTTP **403 Forbidden** untuk Anggota yang membuka `/absensi`, `/admin/*`, atau sub event yang bukan miliknya
- `Super Admin tidak dapat membuat Sub Event. Hanya Admin yang berhak.` (guard JS)
- `Pilih Event Utama terlebih dahulu.`

---

## Catatan untuk Penyusunan Manual Book

1. **Istilah "Super Admin"** di UI hanyalah label portal Admin global — jangan buat bab role terpisah.
2. **Tidak ada** register, lupa password, ubah profil, ganti password mandiri, export data, maupun klaim sertifikat — hindari menuliskannya sebagai fitur.
3. Angka poin di dashboard member bergantung **refresh materialized view** (per jam via `pg_cron`, atau tombol **"Muat Ulang Data"**), jadi poin -1 bisa muncul dengan jeda hingga 1 jam setelah sesi berakhir.

### Referensi berkas utama

| Berkas | Isi |
|---|---|
| `router.php` | Routing, guard role (`require_role('Admin')` untuk `/admin/*`, `require_role('Member')` untuk `/member/*`), security headers |
| `public/login_handler.php` | Autentikasi + rate limit login |
| `public/components/state.js` (`public/assets/js/state.js`) | `navConfig` menu per role |
| `public/assets/js/pages/user.js` | Scanner QR + alur OTP sisi anggota |
| `public/assets/js/pages/event-detail.js` | QR PIC, presensi manual, koreksi, gate waktu |
| `public/member/event/[id]/meeting/[meeting_id]/qr.php` | Endpoint QR/OTP (JWT HS256, TTL, used codes) |
| `schema/ddl.sql` + `migrations/` | Skema tabel, view (`vw_absent`, `vw_event`, `vw_member_event`, `vw_user_event_progress`, `vw_user_attendance_history`, `vw_meeting_stats`) dan matview (`mv_user_dashboard_member`, `mv_attendance_trend_6_months`) — poin dihitung di SQL, bukan di PHP |
