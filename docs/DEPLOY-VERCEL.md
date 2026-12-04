# Deploy SIPUS ke Vercel dan TiDB Cloud

Frontend dan API berjalan di Vercel. Database memakai TiDB Cloud Serverless (kompatibel MySQL). Sampul unggahan disimpan di Vercel Blob. Pengingat WhatsApp dijalankan Vercel Cron sekali sehari.

> Data siswa asli akan berada di internet, di balik login petugas. Pakai kata sandi petugas yang kuat, jangan bagikan link `/presensi` sebagai cara masuk, dan simpan nilai env di Vercel saja, jangan di repo.

## 1. Buat database TiDB Cloud

1. Daftar di tidbcloud.com, lalu buat cluster **Serverless** (region Singapura paling dekat).
2. Di halaman cluster, pilih **Connect**, buat kata sandi, lalu catat host, port (4000), user, dan password.
3. Buat database `perpusku_db`, atau biarkan `npm run setup` yang membuatnya.

## 2. Buat skema di TiDB dari laptop

Jalankan dari folder `backend`, dengan PowerShell:

```powershell
$env:DB_HOST="<host TiDB>"; $env:DB_PORT="4000"; $env:DB_USER="<user TiDB>"; $env:DB_PASSWORD="<password TiDB>"; $env:DB_NAME="perpusku_db"; $env:DB_SSL="true"; npm run setup
```

`backend/.env` tetap menunjuk ke MySQL laptop. Variabel di atas hanya berlaku di jendela PowerShell itu.

### Uji seluruh fitur di TiDB sebelum memindahkan data

Masih di jendela PowerShell yang sama dengan langkah 2, jalankan `npm test`. Test membuat database uji sementara di TiDB, menjalankan setup dua kali, menguji semua alur, lalu menghapus database itu. Lanjutkan hanya jika semua test lulus.

## 3. Salin data laptop ke TiDB

Buka jendela PowerShell baru supaya variabel TiDB dari langkah 2 tidak terbawa. Dari folder `backend`:

```powershell
$env:TARGET_DATABASE_URL="mysql://<user>:<password>@<host>:4000/perpusku_db"; node scripts/copy-db.js
```

Script menyalin akun petugas, kelas, siswa, buku, kalender, pinjaman, pengingat, dan presensi. Sesi login tidak ikut disalin. Jika user TiDB mengandung titik (misalnya `xxxx.root`), tetap tulis apa adanya. Jika password mengandung `@` atau `:`, ganti dengan `%40` atau `%3A`.

### Buat akun admin di TiDB

Masih di jendela dengan variabel TiDB (langkah 2), jalankan `node scripts/create-admin.js email@sekolah "Nama Admin"`. Kata sandi diminta lewat prompt dan tidak tersimpan di riwayat. Akun yang sudah ada dengan email itu dijadikan admin dan sandinya diganti.

## 4. Buat project Vercel

1. Push repo ke GitHub (sudah ada di `nm-al1/SIPUS`).
2. Di vercel.com, pilih **Add New → Project**, impor repo, dan biarkan **Root Directory** di akar repo. `vercel.json` sudah mengatur build dan output.
3. Di **Storage**, buat **Blob store** (akses **Public**, region **Singapore – sin1**) dan hubungkan ke project. Centang **Add a read-write token env var**; tanpa centang ini Vercel tidak membuat `BLOB_READ_WRITE_TOKEN` dan unggah sampul tetap mati. Setelah itu **Redeploy** produksi supaya token terbaca.
4. Di **Settings → Environment Variables**, isi:

| Nama | Nilai |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Data koneksi TiDB |
| `DB_SSL` | `true` |
| `DB_TIDB` | `true` |
| `DB_POOL_SIZE` | `3` |
| `CRON_SECRET` | String acak panjang, misalnya hasil generator kata sandi |
| `FONNTE_TOKEN` | Token perangkat Fonnte (kosongkan untuk mematikan pengingat) |

5. Pilih **Deploy**. Setelah selesai, buka `https://<project>.vercel.app/api/health`. Respons harus berisi `MySQL terhubung`.

## 5. Cek setelah deploy

- Login petugas dengan akun dari laptop.
- Katalog menampilkan 15 buku dengan sampul.
- Buka **Monitor presensi** dari bagian atas ruang petugas, lalu isi satu NIS.
- Unggah satu sampul di **Buku dan stok**. URL sampul harus berawalan `https://...blob.vercel-storage.com`.
- Impor satu file Excel siswa atau buku kecil untuk memastikan unggahan file berjalan.
- Buka **Monitor presensi**, login, lalu pastikan menu petugas tidak bisa dibuka dari tab monitor.
- Di Vercel, buka **Settings → Cron Jobs** dan pastikan `/api/cron/reminders` terdaftar.

## Keamanan

- Header keamanan (CSP ketat, anti-iframe, nosniff, referrer, permissions) diatur di blok `headers` pada `vercel.json`; server lokal memakai nilai yang sama di `backend/src/utils/security-headers.js`. Ubah keduanya bersamaan.
- Login dibatasi 10 kali gagal per email dan 30 kali gagal per alamat IP dalam 15 menit.
- Setiap kali ada kolom atau tabel baru, jalankan `npm run setup` ke TiDB **sebelum** push, supaya versi online yang baru tidak error.

## Batasan

- Paket Hobby Vercel menjalankan cron sekali sehari. Pengingat dikirim antara 09.00 dan 09.59 WITA, bukan tepat pukul 09.00.
- Pembacaan `FOR SHARE` di TiDB dijalankan sebagai pembacaan biasa (`DB_TIDB=true`). Untuk lalu lintas satu sekolah ini aman.
- Halaman presensi memerlukan petugas login di browser monitor dengan sesi khusus presensi. Sesi berlaku delapan jam.
- Vercel Functions membatasi ukuran isi permintaan sekitar 4,5 MB. Di versi online, unggah sampul di bawah 4 MB dan pecah ZIP sampul menjadi beberapa file kecil (batas di laptop tetap 30 MB).
- Batas login gagal berlaku per email. Orang yang mengetahui email petugas dapat menahan login akun itu selama 15 menit dengan sengaja salah sandi 10 kali.
- Sampul unggahan di laptop (`backend/uploads`) tidak ikut terunggah. Saat migrasi, database laptop belum memiliki sampul unggahan; sampul 15 buku asli sudah ikut di build.
