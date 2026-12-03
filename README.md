# GIAT (Graha Informasi Aktivitas Terintegrasi) 🚀

Sistem Informasi Keaktifan Organisasi Mahasiswa Berbasis Web untuk memantau, mengelola, dan meningkatkan partisipasi anggota secara transparan, akuntabel, dan terintegrasi.

---

## 📌 Latar Belakang

Banyak program kerja di organisasi kemahasiswaan tidak berjalan secara optimal akibat minimnya partisipasi anggota dan sulitnya pemantauan keaktifan secara konsisten oleh pengurus. GIAT hadir sebagai solusi digital berbasis web yang mengubah proses pemantauan manual menjadi sistem otomatis berbasis data (*data-driven decision making*).

---

## ✨ Fitur Utama

- 📱 **Presensi QR Code Otomatis**: Pencatatan kehadiran rapat dan kegiatan secara cepat, presisi, dan terverifikasi. Kode QR ditandatangani JWT dan **kedaluwarsa otomatis** (default 5 menit), sehingga kode lama tidak dapat dipakai ulang.
- 🛠️ **Presensi Manual Admin**: Mekanisme cadangan (*fallback*) bagi pengurus untuk menangani kendala teknis perangkat di lapangan.
- 🎮 **Gamifikasi & Sistem Poin**: Mendorong budaya aktif melalui kalkulasi poin otomatis:
  - `+3` poin untuk setiap kehadiran rapat/kegiatan.
  - `-1` poin untuk setiap ketidakhadiran (absensi).
- 🏆 **Papan Leaderboard**: Visualisasi peringkat keaktifan anggota secara *real-time* untuk membangun kompetisi yang sehat.
- 📜 **Integrasi Syarat Sertifikat**: Akumulasi poin dijadikan syarat utama klaim sertifikat kepengurusan di akhir periode.
- 📊 **Dashboard Manajerial**: Panel kontrol terpusat bagi pengurus untuk menganalisis keaktifan anggota dan mengambil keputusan berbasis data valid.

---

## 🛠️ Stack Teknologi

- **Frontend**: HTML5, CSS3, JavaScript (Bootstrap)
- **Backend**: PHP (Native)
- **Database**: PostgreSQL (via PDO `pdo_pgsql`)
- **Tools & Libraries**: HTML5-QRCode Scanner, jsQR, Chart.js, JWT HS256 (native HMAC, tanpa dependency)

---

## 🚀 Panduan Menjalankan Proyek

### 1. Prasyarat
- PHP 8.x dengan ekstensi `pdo_pgsql` aktif
- PostgreSQL Server

### 2. Konfigurasi Environment
Salin file konfigurasi `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```
Sesuaikan parameter database dan konfigurasi di dalam file `.env`:
```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=pbl_db
DB_USER=postgres
DB_PASS=password_anda
LOG_MAX_SIZE=5M
JWT_SECRET=ganti_dengan_secret_acak_panjang
QR_TOKEN_TTL=300
```

- `JWT_SECRET` — kunci HMAC-SHA256 untuk menandatangani token QR. **Wajib** diganti di produksi; bila kosong, sistem memakai fallback bawaan yang tidak aman.
- `QR_TOKEN_TTL` — masa berlaku token QR dalam detik (default `300` = 5 menit).

### 3. Migrasi Database
Jalankan migrasi untuk membuat tabel dan struktur skema:
```bash
php migration up
# atau jika file memiliki izin eksekusi
./migration up
```

Perintah migrasi lainnya:
```bash
php migration down            # Rollback 1 migrasi terakhir
php migration create <nama>   # Buat file template migrasi baru
php migration seed            # Isi dummy data (20 data per tabel)
```

### 4. Menjalankan Server Lokal
Jalankan built-in web server PHP menggunakan script router:
```bash
# Mode standar
php -S localhost:8080 router.php

# Mode hening (menghilangkan log internal Accepted/Closing dari PHP)
php -q -S localhost:8080 router.php
```
Akses aplikasi melalui browser di `http://localhost:8080`.

### 5. Konvensi Routing & Clean URL
Sistem routing berbasis file (`router.php`) di dalam folder `public/`:
- **Clean URL**: Akses file PHP tanpa ekstensi `.php` (misal: `/admin/event` -> `public/admin/event/index.php`, `/login_handler` -> `public/login_handler.php`).
- **Dynamic Path Parameter**:
  - File `[param].php`: Menangkap segmen URL terakhir (misal `/event/123` dipetakan ke `public/event/[id].php`).
  - Folder `[param]/`: Menangkap segmen URL dinamis di tengah/akhir (misal `/event/123/edit` dipetakan ke `public/event/[id]/edit.php`).
- Nilai parameter otomatis tersedia di `$_GET['param']` dan variabel `$route_params['param']`.
- **Role & Auth Guard**:
  - `/login`: Pengguna yang sudah login diarahkan otomatis ke `/admin/event` (Admin) atau `/` (Member).
  - `/admin/*`: Diproteksi penuh oleh `require_role('Admin')`. Jika belum login diarahkan ke `/login?error=Login is required`, dan jika role bukan Admin mengembalikan respon `403 Forbidden`.
  - Helper otorisasi tersedia di `config/session.php`: `is_logged_in()`, `current_user()`, `current_role()`, `has_role($role)`, `require_login()`, dan `require_role($role)`.

### 6. Sistem Logging (`config/logger.php`)
- **Lokasi File Log**: `log/app.log` (rotasi otomatis ke `log/<epoch>.log` jika melebihi ukuran `LOG_MAX_SIZE`).
- **Pencatatan Otomatis**: Setiap request dynamic yang diproses oleh `router.php` otomatis dicatat ke file log dan terminal:
  ```text
  [YYYY-MM-DD HH:MM:SS] [INFO] <ip> <method> <path> -> <target_route>
  ```
- **Helper Fungsi Manual**:
  - `write_log(string $message, string $level = 'INFO', array $context = []): void`
  - `logger(string $message, string $level = 'INFO', array $context = []): void`

### 7. Pengecekan Sintaks PHP
```bash
find . -name "*.php" -not -path "*/.*" -exec php -l {} +
```

### 8. QR Presensi Bertanda Tangan (JWT)

Kode QR yang ditampilkan layar PIC bukan sekadar string acak, melainkan **JWT HS256** yang ditandatangani server. Isi QR dapat dipindai tanpa akses database, namun hanya token sah yang diterima.

**Klaim token:**

| Klaim | Isi |
|---|---|
| `ev` | ID event |
| `mt` | ID meeting (sub event) |
| `iat` | Waktu terbit (epoch detik) |
| `exp` | Waktu kedaluwarsa (epoch detik) |

**Alur:**

1. `GET /member/event/{id}/meeting/{id}/qr` mengembalikan token aktif dari `data/qr_<meeting_id>.txt`.
2. Bila file kosong, token sudah dipakai, atau `exp` lewat — server menerbitkan token baru secara otomatis.
3. Member memindai QR; klien membaca klaim `ev`/`mt` untuk routing lalu mengirim token apa adanya ke `POST` endpoint yang sama.
4. Server memverifikasi tanda tangan, `exp` (toleransi 30 detik), serta kecocokan `ev`/`mt` dengan URL — sebelum mencocokkan token dengan file aktif.
5. Token baru ditandai terpakai (`data/used_codes.txt`) **setelah** OTP terverifikasi, sehingga QR berganti hanya ketika presensi benar-benar tercatat.

**Mengapa JWT, bukan kode acak biasa:**

- **Expiry nyata** — QR lama tidak bisa dipakai selamanya; berganti otomatis tiap `QR_TOKEN_TTL` detik.
- **Tanpa state untuk validasi awal** — tanda tangan bisa diperiksa tanpa membaca file, sehingga penyalahgunaan (token event/meeting lain, token diubah) langsung ditolak `409`.
- **Klaim terikat konteks** — token meeting 96 tidak berlaku di URL meeting 97.

**Konsekuensi operasional:**

- `JWT_SECRET` harus sama di semua worker/instance; mengganti secret akan membatalkan semua QR yang sedang tayang.
- QR lama yang tersimpan di `data/qr_*.txt` dari versi sebelumnya (32 karakter hex) otomatis ditolak dan diganti pada `GET` berikutnya — tidak perlu migrasi data.
- Folder `data/` **tidak dilacak git** dan harus kosong di repo. Isinya (token QR aktif, sesi OTP, `used_codes.txt`) adalah state runtime yang dibuat otomatis oleh `qr_data_dir()` saat pertama kali dipakai, jadi cukup pastikan foldernya ada dan dapat ditulis proses PHP.

---

## 📝 Format Commit & Alur Kerja Git

Repository ini terhubung dengan Notion Task Status Sync melalui GitHub Actions. Setiap pesan commit **wajib** menyertakan Task ID di bagian depan:

```bash
git commit -m "<task_id> - <pesan>"
# Contoh: git commit -m "16 - Update data"
```
Setiap *push* ke remote branch akan otomatis mengubah status task di Notion menjadi **In progress**.
