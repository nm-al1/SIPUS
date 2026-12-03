# Struktur Proyek dan Arsitektur SIPUS Digital

Sistem Informasi Perpustakaan SMK Mutiara Ilmu Makassar · diperbarui 3 Desember 2026

Dokumen ini merangkum arsitektur, teknologi, dan susunan folder sesuai kode di repo. Diagram perilaku dan ERD ada di [UML_SIPUS_Digital.md](UML_SIPUS_Digital.md). Kebutuhan produk ada di [PRD_SIPUS_Digital_v1.md](PRD_SIPUS_Digital_v1.md).

## 1. Arsitektur

```text
Browser (petugas, siswa, monitor presensi)
        │  HTTPS, JSON, token sesi "Authorization: Bearer"
        ▼
Frontend React SPA (frontend/dist)
        │  /api/*
        ▼
Backend Express (backend/src)  ──►  Fonnte (WhatsApp)
        │                      ──►  Open Library / Google Books (data ISBN)
        │                      ──►  Vercel Blob (sampul unggahan, saat online)
        ▼
MySQL 8 (laptop) atau TiDB Cloud (online)
```

| Lingkungan | Frontend | Backend | Database | Pengingat WA | Sampul unggahan |
|---|---|---|---|---|---|
| Laptop demo | Disajikan Express dari `frontend/dist` di `127.0.0.1:5000` | `node src/server.js` | MySQL lokal `perpusku_db` | Penjadwal tiap menit | `backend/uploads/sampul-buku` |
| Online | Vercel (statis) | Vercel Function `api/index.js` | TiDB Cloud Serverless (MySQL, TLS) | Vercel Cron harian 09.00–09.59 WITA | Vercel Blob |

## 2. Teknologi

| Lapisan | Teknologi |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS 4, React Router 7, Axios, lucide-react |
| Animasi | GSAP (foto beranda), Motion (hasil pencarian, dialog), Lenis (scroll beranda); semua mengikuti preferensi Kurangi Gerakan |
| Backend | Node.js 22+, Express 4, mysql2 (pool dan transaksi), bcryptjs, cors, dotenv |
| File | Excel `.xlsx` dibaca/ditulis sendiri (`saxes`, `yauzl`, `zip-stream`); sampul divalidasi dari byte gambar |
| Hosting | Vercel (frontend, function, cron, Blob) dan TiDB Cloud |
| Pengujian | `node --test` dengan database uji sementara (`backend/test/library.test.js`) |

Autentikasi memakai token acak 32 byte. Server hanya menyimpan hash SHA-256 token di tabel `sessions`, berlaku delapan jam, dan dicabut saat logout. Kata sandi disimpan dengan bcrypt. Login dibatasi 10 kali gagal per email dalam 15 menit. Sesi bertipe `staff` membuka ruang petugas, sedangkan sesi `kiosk` (dibuat dari login monitor presensi) hanya boleh mencatat kehadiran.

## 3. Susunan folder

```text
Perpusku/
├── api/index.js                 # Entry Vercel: meneruskan /api ke aplikasi Express
├── vercel.json                  # Build, rewrite SPA, durasi function, cron pengingat
├── Mulai-Demo.cmd               # Launcher demo di laptop (setup, seed, buka browser)
├── backend/
│   ├── src/
│   │   ├── server.js            # Aplikasi Express, rute cron, sajian frontend lokal
│   │   ├── config/db.js         # Pool MySQL, TLS, mode TiDB
│   │   ├── routes/library.js    # Semua rute API: auth, siswa, buku, sirkulasi, presensi, laporan
│   │   ├── reminders.js         # Penjadwal dan rute pengingat WhatsApp (Fonnte)
│   │   └── utils/
│   │       ├── calendar.js      # Hari sekolah, libur nasional, jatuh tempo, denda
│   │       ├── isbn.js          # Validasi ISBN, data Open Library / Google Books
│   │       ├── book-covers.js   # Validasi dan penyimpanan sampul (disk atau Vercel Blob)
│   │       ├── student-workbook.js  # Baca/tulis Excel siswa, buku, kehadiran
│   │       ├── zip-reader.js    # Pembaca ZIP sampul dan xlsx
│   │       ├── class-name.js    # Normalisasi nama kelas
│   │       └── response.js      # Format respons JSON
│   ├── scripts/
│   │   ├── setup.js             # Membuat dan memigrasi skema database
│   │   ├── demo.js              # Data contoh: 15 buku asli, 10 siswa, skenario pinjaman
│   │   ├── demo-wa.js           # Uji kirim pengingat ke nomor penguji
│   │   ├── copy-db.js           # Salin data laptop ke database online
│   │   ├── create-admin.js      # Buat admin pertama atau jadikan akun admin
│   │   └── launch.js            # Menjalankan server dan membuka browser
│   ├── test/library.test.js     # Pengujian API end-to-end
│   └── database.sql             # Skema dasar (skema lengkap dibuat setup.js)
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Rute publik, presensi, dan ruang petugas
│   │   ├── pages/
│   │   │   ├── Public.jsx       # Beranda, katalog, login, monitor presensi
│   │   │   ├── Circulation.jsx  # Peminjaman (daftar beberapa judul) dan pengembalian
│   │   │   ├── ActiveLoans.jsx  # Pinjaman aktif, perpanjangan, libur tambahan
│   │   │   ├── Master.jsx       # Buku dan stok (scan ISBN), data siswa
│   │   │   ├── Operations.jsx   # Dashboard, WhatsApp, laporan dengan kop sekolah
│   │   │   └── Staff.jsx        # Akun petugas
│   │   ├── components/          # Tabel, dialog, pemilih buku, Excel, sampul, kelas, libur
│   │   ├── services/            # Klien API, unduhan file, pencarian, Kurangi Gerakan
│   │   └── assets/              # Foto beranda, logo, kop, sampul bawaan (nama = ISBN/kode)
│   └── vite.config.js
├── docs/                        # PRD, UML/ERD, panduan demo, Fonnte, deploy
└── design/                      # Acuan visual FigCraft dan render
```

## 4. Alur data penting

- **Peminjaman.** `POST /api/loans` menerima beberapa judul. Kuota, tunggakan, dan stok diperiksa lalu disimpan dalam satu transaksi database. Satu judul gagal berarti semua batal.
- **Hari sekolah.** `calendar.js` menghitung jatuh tempo lima hari sekolah dan denda dengan melewati akhir pekan, libur nasional bawaan, dan libur tambahan dari tabel `school_calendar`.
- **Presensi.** Petugas membuka monitor lewat **Monitor presensi** dengan sesi `kiosk`. Siswa mengetik atau scan NIS dan tercatat sekali per hari. Sesi monitor tidak bisa membuka data siswa atau menu petugas.
- **Pengingat.** `reminders.tick()` memilih pinjaman H-1, mencatat percobaan, lalu mengirim ke Fonnte. Di laptop dipanggil tiap menit, sedangkan online dipanggil Vercel Cron.
- **Laporan.** Sirkulasi, inventaris, dan kehadiran dicetak A4 dengan kop resmi di setiap halaman. Kehadiran juga dapat diunduh sebagai Excel.

## 5. Menjalankan

- Laptop: jalankan `Mulai-Demo.cmd`, atau `npm ci` di `backend` dan `frontend`, lalu `npm run build` di `frontend`, `npm run setup` dan `npm start` di `backend`.
- Pengujian: `npm test` di `backend` (memerlukan MySQL lokal; membuat lalu menghapus database uji).
- Online: ikuti [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md).
