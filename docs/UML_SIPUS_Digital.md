# UML dan ERD SIPUS Digital

Versi: 1.0 · sesuai implementasi  
Tanggal: 3 Desember 2026  
Mitra: Perpustakaan SMK Mutiara Ilmu Makassar  
Acuan: [PRD SIPUS Digital v1](PRD_SIPUS_Digital_v1.md)

Dokumen ini menggambarkan sistem yang sudah berjalan di repo, bukan lagi rancangan awal. Nama tabel, kolom, rute API, dan status mengikuti kode di `backend/` dan `frontend/`. Rancangan awal tersimpan di riwayat git (versi 0.1, 9 November 2026).

## 1. Cara membaca

- Use case dan activity ditulis dalam **PlantUML**. Sequence, ERD, dan state ditulis dalam **Mermaid**.
- Blok `plantuml` memerlukan renderer PlantUML (misalnya ekstensi VS Code atau plantuml.com). Blok `mermaid` tampil langsung di GitHub.
- `<<include>>` menunjuk fungsi yang selalu dijalankan oleh use case utama. `<<extend>>` menunjuk perilaku tambahan yang hanya terjadi pada kondisi tertentu.
- Semua use case petugas memerlukan sesi petugas yang valid (token sesi delapan jam). Login tidak diulang pada setiap operasi.

## 2. Aktor dan aturan

| Aktor | Interaksi |
|---|---|
| Siswa dan pengunjung | Membuka beranda dan katalog, mengisi presensi kunjungan dengan NIS, menerima pengingat WhatsApp. Tanpa akun. |
| Petugas perpustakaan | Login, mengelola siswa, kelas, buku, akun petugas, peminjaman, pengembalian, denda, libur tambahan, pengingat, dan laporan. |
| Kepala sekolah | Menerima laporan cetak dari petugas. Tidak memiliki akun. |
| Penjadwal | Proses sistem yang menjalankan pengingat. Di server lokal berjalan tiap menit; di Vercel dipicu cron harian. |
| Fonnte (gateway WhatsApp) | Menerima permintaan pesan dan mengembalikan hasil gateway. |
| Open Library / Google Books | Sumber data judul, penulis, dan sampul saat ISBN belum terdaftar. |

| ID | Aturan yang diterapkan |
|---|---|
| A-01 | Siswa diidentifikasi dengan NIS. Petugas memproses transaksi; siswa tidak login. |
| A-02 | Masa pinjam lima hari sekolah, termasuk hari pinjam bila hari sekolah. Sabtu, Minggu, libur nasional bawaan (2026–2027), dan libur tambahan dilewati. |
| A-03 | Kuota maksimal tiga eksemplar yang masih dipegang, dijumlahkan dari semua transaksi aktif. Satu kali konfirmasi dapat berisi beberapa judul; tiap judul menjadi satu baris pinjaman dengan jatuh tempo sama. |
| A-04 | Pinjaman baru diblokir jika ada pinjaman lewat jatuh tempo atau denda belum lunas, walaupun kuota tersisa. |
| A-05 | Denda Rp2.000 × eksemplar × hari sekolah terlambat. Denda berhenti saat buku diterima fisik. |
| A-06 | Stok berkurang saat pinjaman tersimpan. Tanpa denda, stok kembali saat buku diterima. Dengan denda, stok kembali setelah pelunasan. |
| A-07 | Penyimpanan pinjaman beserta perubahan stok berjalan dalam satu transaksi database. Jika satu judul gagal, tidak ada yang tersimpan. Pengembalian berulang tidak menambah stok dua kali. |
| A-08 | Perpanjangan dihitung per transaksi selama buku masih dipegang dan belum lewat jatuh tempo. Perubahan libur tambahan menghitung ulang pinjaman aktif yang belum lewat jatuh tempo. |
| A-09 | Pengingat dijadwalkan satu hari sekolah sebelum jatuh tempo, mulai pukul 09.00 WITA. Status **Diproses** berarti gateway menerima permintaan; **Diterima** dicatat petugas setelah melihat pesan di HP penerima. |
| A-10 | Presensi hanya untuk siswa aktif dan tercatat sekali per hari (WITA). Monitor dibuka petugas dengan sesi khusus `kiosk` yang ditolak di semua rute petugas lain. |
| A-11 | Login ditahan 15 menit setelah 10 kali gagal untuk email yang sama. |
| A-12 | Hanya peran `admin` yang mengelola akun petugas (buat akun, pilih peran, ganti sandi). Admin pertama dibuat dengan script `create-admin.js`. |

## 3. Use case diagram

### 3.1 Layanan publik

```plantuml
@startuml
left to right direction
actor "Siswa / pengunjung" as Siswa
actor "Petugas" as Petugas
rectangle "SIPUS Digital" {
  usecase "Melihat beranda dan aturan pinjam" as UC_Beranda
  usecase "Mencari dan melihat katalog" as UC_Katalog
  usecase "Mengisi presensi kunjungan" as UC_Presensi
  usecase "Memvalidasi NIS siswa aktif" as UC_NIS
  usecase "Login petugas" as UC_Login
  usecase "Logout petugas" as UC_Logout
}
Siswa -- UC_Beranda
Siswa -- UC_Katalog
Siswa -- UC_Presensi
UC_Presensi ..> UC_NIS : <<include>>
Petugas -- UC_Login
Petugas -- UC_Logout
usecase "Membuka monitor presensi" as UC_Monitor
Petugas -- UC_Monitor
UC_Presensi ..> UC_Monitor : <<requires>>
note bottom of UC_Presensi
  Sekali per hari per siswa.
  Hanya menampilkan nama, kelas, dan jam.
  Sesi monitor tidak membuka ruang petugas.
end note
@enduml
```

### 3.2 Operasional petugas

```plantuml
@startuml
left to right direction
actor "Petugas" as Petugas
actor "Open Library /\nGoogle Books" as Katalog
rectangle "SIPUS Digital" {
  usecase "Mengelola akun petugas" as UC_Akun
  usecase "Mengelola kelas dan siswa" as UC_Siswa
  usecase "Impor / ekspor Excel siswa" as UC_ExcelSiswa
  usecase "Mengelola buku dan stok" as UC_Buku
  usecase "Impor / ekspor Excel buku\ndan ZIP sampul" as UC_ExcelBuku
  usecase "Scan ISBN" as UC_ISBN
  usecase "Mengambil data buku\ndari internet" as UC_Internet
  usecase "Memproses peminjaman\nbeberapa judul" as UC_Pinjam
  usecase "Memeriksa status, tunggakan,\nkuota, dan stok" as UC_Syarat
  usecase "Menghitung jatuh tempo" as UC_Tempo
  usecase "Mengelola pinjaman aktif" as UC_Aktif
  usecase "Mengubah perpanjangan" as UC_Panjang
  usecase "Mengelola libur tambahan" as UC_Libur
  usecase "Mencatat penerimaan buku" as UC_Terima
  usecase "Menghitung denda" as UC_Denda
  usecase "Mengonfirmasi pelunasan" as UC_Lunas
  usecase "Membuat dan mencetak laporan" as UC_Laporan
  usecase "Mengunduh Excel kehadiran" as UC_ExcelHadir
}
Petugas -- UC_Akun
Petugas -- UC_Siswa
Petugas -- UC_Buku
Petugas -- UC_Pinjam
Petugas -- UC_Aktif
Petugas -- UC_Terima
Petugas -- UC_Laporan
UC_ExcelSiswa ..> UC_Siswa : <<extend>>
UC_ExcelBuku ..> UC_Buku : <<extend>>
UC_ISBN ..> UC_Buku : <<extend>>
UC_Internet ..> UC_ISBN : <<extend>>\n[ISBN belum terdaftar]
Katalog -- UC_Internet
UC_Pinjam ..> UC_Syarat : <<include>>
UC_Pinjam ..> UC_Tempo : <<include>>
UC_Panjang ..> UC_Aktif : <<extend>>
UC_Libur ..> UC_Aktif : <<extend>>
UC_Terima ..> UC_Denda : <<include>>
UC_Lunas ..> UC_Terima : <<extend>>\n[denda > 0]
UC_ExcelHadir ..> UC_Laporan : <<extend>>\n[jenis Kehadiran]
@enduml
```

### 3.3 Pengingat WhatsApp

```plantuml
@startuml
left to right direction
actor "Penjadwal" as Jadwal
actor "Petugas" as Petugas
actor "Fonnte" as WA
actor "Siswa / wali" as Penerima
rectangle "SIPUS Digital" {
  usecase "Mengirim pengingat H-1" as UC_Kirim
  usecase "Memeriksa kelayakan\ndan duplikasi" as UC_Layak
  usecase "Melihat status pengiriman" as UC_Status
  usecase "Mengirim ulang pesan gagal" as UC_Ulang
  usecase "Menandai pesan diterima" as UC_Terima
}
Jadwal -- UC_Kirim
UC_Kirim ..> UC_Layak : <<include>>
UC_Kirim -- WA
WA -- Penerima
Petugas -- UC_Status
UC_Ulang ..> UC_Status : <<extend>>\n[status Gagal]
UC_Terima ..> UC_Status : <<extend>>\n[sudah dicek di HP]
@enduml
```

### 3.4 Ringkasan skenario

| Use case | Prasyarat | Hasil berhasil | Alternatif utama |
|---|---|---|---|
| Presensi | Petugas sudah membuka monitor dengan sesi `kiosk` | Kunjungan hari ini tercatat dengan jam WITA | Sudah tercatat hari ini; NIS tidak dikenal atau nonaktif ditolak |
| Peminjaman | Sesi petugas; NIS valid dan layak | Semua judul di daftar tersimpan, stok berkurang, jatuh tempo terbentuk | Kuota terlampaui, stok kurang, tunggakan: tidak ada yang tersimpan |
| Pinjaman aktif | Pinjaman belum diterima dan belum lewat jatuh tempo | Perpanjangan atau libur tambahan menggeser batas kembali | Pratinjau kedaluwarsa (409), lewat jatuh tempo ditolak |
| Pengembalian | Pinjaman terbuka | Tanpa denda selesai; dengan denda menunggu pelunasan | Nominal pelunasan tidak sama ditolak |
| Scan ISBN | Sesi petugas | Buku terdaftar terbuka; ISBN baru mengisi form | Data internet kosong atau offline: isi manual |
| Pengingat | Siswa aktif, nomor siap, pinjaman terbuka | Pesan diproses gateway dan tercatat | Gagal (bisa kirim ulang), Dilewati bila sudah jatuh tempo |
| Laporan | Sesi petugas | Pratinjau, cetak A4 dengan kop di setiap halaman, Excel kehadiran | Tidak ada data pada periode |
| Akun petugas | Sesi admin | Akun baru langsung bisa login; ganti sandi mencabut sesi lama | Bukan admin (403), email sudah dipakai, sandi < 8 karakter |

## 4. Activity diagram

### 4.1 Presensi kunjungan

```plantuml
@startuml
|Petugas|
start
:Buka Monitor presensi dan login;
|SIPUS Digital|
:Buat sesi scope kiosk (8 jam);
|Siswa|
:Scan kartu atau ketik NIS di /presensi;
|SIPUS Digital|
if (Sesi kiosk masih berlaku?) then (ya)
else (tidak)
  :Arahkan ke login monitor;
  stop
endif
:Cari siswa aktif dengan NIS tersebut;
if (Ditemukan?) then (ya)
  :INSERT IGNORE kunjungan (siswa, tanggal WITA);
  if (Sudah tercatat hari ini?) then (ya)
    :Tampilkan "Sudah tercatat hari ini";
  else (tidak)
    :Tampilkan "Selamat datang", nama, kelas, jam;
  endif
else (tidak)
  :Tampilkan "NIS tidak terdaftar sebagai siswa aktif";
endif
:Kosongkan form setelah 4 detik;
stop
@enduml
```

### 4.2 Peminjaman beberapa judul

```plantuml
@startuml
|Petugas|
start
:Masukkan NIS dan pilih Cek NIS;
|SIPUS Digital|
:Tampilkan siswa, eksemplar dipegang, dan sisa kuota;
if (Aktif, tanpa tunggakan, kuota > 0?) then (ya)
  repeat
    |Petugas|
    :Pilih atau scan buku, isi jumlah;
    |SIPUS Digital|
    :Batasi jumlah ke min(sisa kuota, sisa stok);
    |Petugas|
    :Tambah ke daftar atau hapus item yang salah;
    |SIPUS Digital|
    :Hitung ulang sisa kuota;
  repeat while (Tambah judul lain?) is (ya)
  |Petugas|
  :Konfirmasi daftar;
  |SIPUS Digital|
  :Mulai transaksi database;
  :Kunci siswa, cek status, tunggakan, kuota total;
  :Kurangi stok tiap judul (urut ID buku);
  if (Semua judul cukup?) then (ya)
    :Simpan satu baris pinjaman per judul;
    :Commit dan tampilkan kode pinjam serta jatuh tempo;
  else (tidak)
    :Rollback, tidak ada yang tersimpan;
    :Tampilkan judul yang stoknya kurang;
  endif
else (tidak)
  :Tampilkan alasan penolakan dan tautan tunggakan;
endif
stop
@enduml
```

### 4.3 Pengembalian dan denda

```plantuml
@startuml
|Petugas|
start
:Cari kode pinjam, siswa, atau judul;
:Pilih Catat buku diterima fisik;
|SIPUS Digital|
:Hitung hari sekolah terlambat x eksemplar x Rp2.000;
if (Denda = 0?) then (ya)
  :Status selesai, stok kembali;
else (tidak)
  :Simpan tanggal terima dan denda tetap;
  :Status Menunggu pelunasan, stok belum kembali;
  |Petugas|
  :Terima uang tunai sesuai denda;
  :Pilih Konfirmasi pembayaran tunai;
  |SIPUS Digital|
  if (Nominal sama dengan denda?) then (ya)
    :Status selesai, stok kembali;
  else (tidak)
    :Tolak pelunasan;
  endif
endif
stop
@enduml
```

### 4.4 Pengingat WhatsApp otomatis

```plantuml
@startuml
|Penjadwal|
start
:Jalan tiap menit (lokal) atau cron harian 09.00 WITA (Vercel);
|SIPUS Digital|
if (Token Fonnte tersedia?) then (ya)
  :Ambil pinjaman terbuka yang jatuh tempo <= hari sekolah berikutnya;
  while (Masih ada kandidat?)
    :Kunci pinjaman, cek siswa aktif, nomor siap, belum ada log;
    if (Sudah masuk tanggal jatuh tempo?) then (ya)
      :Catat Dilewati;
    elseif (Hari ini H-1 dan >= 09.00 WITA?) then (ya)
      :Catat percobaan, kirim ke Fonnte;
      :Catat Diproses / Gagal / Belum tahu;
    else (belum waktunya)
    endif
  endwhile
else (tidak)
endif
stop
@enduml
```

### 4.5 Scan ISBN

```plantuml
@startuml
|Petugas|
start
:Scan barcode atau ketik ISBN di Buku dan stok;
|SIPUS Digital|
:Normalisasi dan validasi checksum ISBN-10/13;
if (Cocok dengan buku di database?) then (ya)
  :Buka form ubah buku beserta stoknya;
else (tidak)
  if (ISBN valid?) then (ya)
    :Cari di Open Library, lalu Google Books;
    if (Data ditemukan?) then (ya)
      :Isi judul, penulis, dan pratinjau sampul;
    else (tidak)
      :Form kosong dengan ISBN terisi;
    endif
  else (tidak)
    :Form kosong dengan kode koleksi terisi;
  endif
  |Petugas|
  :Periksa, lengkapi stok dan rak, simpan;
  |SIPUS Digital|
  :Unduh sampul dari covers.openlibrary.org bila dipilih;
endif
stop
@enduml
```

### 4.6 Laporan

```plantuml
@startuml
|Petugas|
start
:Pilih jenis laporan;
if (Sirkulasi atau Kehadiran?) then (ya)
  :Pilih rentang tanggal;
endif
|SIPUS Digital|
:Validasi tanggal dan ambil seluruh hasil filter;
:Tampilkan pratinjau 10 baris per halaman;
|Petugas|
if (Cetak?) then (ya)
  |SIPUS Digital|
  :Cetak A4 dengan kop sekolah di setiap halaman;
elseif (Unduh Excel kehadiran?) then (ya)
  |SIPUS Digital|
  :Buat file Kehadiran-SIPUS.xlsx;
else (tidak)
endif
stop
@enduml
```

## 5. Sequence diagram

### 5.1 Presensi

```mermaid
sequenceDiagram
  actor P as Petugas
  actor S as Siswa
  participant UI as Halaman /presensi
  participant API as Express /api
  participant DB as MySQL
  P->>UI: Login monitor (/login?lanjut=/presensi)
  UI->>API: POST /login {email, password, kiosk:true}
  API->>DB: INSERT sessions(scope='kiosk')
  API-->>UI: token monitor
  S->>UI: Scan / ketik NIS + Enter
  UI->>API: POST /attendance {nis} + Bearer token monitor
  API->>DB: Cek sesi (scope kiosk hanya /attendance, /me, /logout)
  API->>DB: SELECT siswa aktif berdasarkan member_code
  alt siswa ditemukan
    API->>DB: INSERT IGNORE attendance(member_id, day, checked_at)
    API->>DB: SELECT jam kunjungan hari ini
    API-->>UI: 200 {name, class_name, time, already}
    UI-->>S: Selamat datang / Sudah tercatat hari ini
  else tidak ditemukan atau nonaktif
    API-->>UI: 404 pesan umum
    UI-->>S: Hubungi petugas
  end
```

### 5.2 Peminjaman beberapa judul

```mermaid
sequenceDiagram
  actor P as Petugas
  participant UI as Halaman Peminjaman
  participant API as POST /loans
  participant DB as MySQL
  P->>UI: Cek NIS
  UI-->>P: Sisa kuota = 3 - eksemplar dipegang
  loop tiap judul
    P->>UI: Pilih buku + jumlah, Tambah ke daftar
    UI-->>P: Daftar dan sisa kuota diperbarui
  end
  P->>UI: Konfirmasi N judul
  UI->>API: {member_id, items:[{book_id, quantity}]}
  API->>DB: BEGIN
  API->>DB: SELECT kalender FOR SHARE, siswa FOR UPDATE
  API->>DB: SELECT pinjaman terbuka (tunggakan, kuota)
  loop tiap judul urut ID
    API->>DB: UPDATE books SET stock=stock-n WHERE stock>=n
    API->>DB: INSERT borrowings
  end
  alt semua berhasil
    API->>DB: COMMIT
    API-->>UI: 201 {loans[], due_date}
  else kuota, tunggakan, atau stok gagal
    API->>DB: ROLLBACK
    API-->>UI: 409 pesan penolakan
  end
```

### 5.3 Pengembalian dan pelunasan

```mermaid
sequenceDiagram
  actor P as Petugas
  participant API as Express /api
  participant DB as MySQL
  P->>API: POST /loans/:id/receive
  API->>DB: SELECT pinjaman FOR UPDATE
  API->>API: denda = hari sekolah terlambat x eksemplar x 2000
  alt denda = 0
    API->>DB: status returned, stok + eksemplar
  else denda > 0
    API->>DB: received_date, fine_amount, status overdue
    P->>API: POST /loans/:id/pay {amount}
    API->>DB: SELECT pinjaman FOR UPDATE
    API->>DB: status returned, paid_by, stok + eksemplar
  end
  API-->>P: Ringkasan pinjaman terbaru
```

### 5.4 Pengingat otomatis

```mermaid
sequenceDiagram
  participant J as Penjadwal / Vercel Cron
  participant API as reminders.tick
  participant DB as MySQL
  participant F as Fonnte
  actor W as HP siswa / wali
  actor P as Petugas
  J->>API: tick()
  API->>DB: Kandidat pinjaman H-1
  API->>DB: BEGIN, kunci pinjaman, INSERT reminders + reminder_attempts
  API->>DB: COMMIT
  API->>F: POST /send {target, message}
  F-->>API: status gateway
  API->>DB: UPDATE state Diproses / Gagal / Belum tahu
  F-->>W: Pesan WhatsApp
  P->>W: Memeriksa pesan di HP
  P->>API: POST /reminders/:id/confirm
  API->>DB: state Diterima, checked_by
```

### 5.5 Scan ISBN

```mermaid
sequenceDiagram
  actor P as Petugas
  participant UI as Buku dan stok
  participant API as GET /books/lookup
  participant DB as MySQL
  participant OL as Open Library / Google Books
  P->>UI: Scan barcode (Enter)
  UI->>API: ?isbn=9786022916864
  API->>DB: Cari isbn tanpa tanda hubung/spasi
  alt terdaftar
    API-->>UI: {found:true, book}
  else belum terdaftar dan ISBN valid
    API->>OL: Ambil judul, penulis, sampul (timeout 8 dtk)
    OL-->>API: data atau kosong
    API-->>UI: {found:false, isbn, suggestion}
  end
  UI-->>P: Form ubah / form tambah terisi
```

## 6. ERD (struktur database)

```mermaid
erDiagram
  users ||--o{ sessions : "memiliki"
  users ||--o{ login_failures : "dicatat per email"
  users ||--o{ borrowings : "melayani (user_id)"
  classes |o--o{ members : "berisi"
  members ||--o{ borrowings : "meminjam"
  members ||--o{ attendance : "berkunjung"
  categories |o--o{ books : "mengelompokkan"
  books ||--o{ borrowings : "dipinjam"
  borrowings ||--o| reminders : "diingatkan"
  borrowings ||--o{ reminder_attempts : "dicoba kirim"

  users {
    int id PK
    varchar name
    varchar email UK
    varchar password "hash bcrypt"
    enum role "admin, petugas"
    timestamp created_at
    timestamp updated_at
  }
  sessions {
    char token_hash PK "SHA-256 token"
    int user_id FK
    datetime expires_at "UTC, 8 jam"
    varchar scope "staff, kiosk"
  }
  login_failures {
    int id PK
    varchar email
    datetime failed_at "UTC, dihapus setelah login berhasil"
  }
  classes {
    int id PK
    varchar name UK "unik tanpa beda huruf besar"
  }
  members {
    int id PK
    varchar member_code UK "NIS"
    varchar name
    int class_id FK
    varchar phone "format 62..."
    varchar phone_owner "siswa, wali"
    datetime consent_at "pengingat siap"
    enum status "active, inactive"
    varchar class_name "warisan migrasi"
    timestamp created_at
    timestamp updated_at
  }
  categories {
    int id PK
    varchar name UK
    text description
  }
  books {
    int id PK
    varchar isbn UK "ISBN atau kode koleksi"
    varchar title
    varchar author
    int category_id FK
    varchar shelf "lokasi rak"
    int stock "tersedia"
    int lost "hilang"
    boolean archived
    varchar cover_image "URL sampul unggahan"
    text description
  }
  borrowings {
    int id PK
    varchar borrow_code UK
    int member_id FK
    int book_id FK
    int user_id FK "petugas pencatat"
    int quantity
    date borrow_date
    date due_date
    smallint extension_days
    date extension_base_date
    date received_date
    int received_by "users.id"
    decimal fine_amount
    date paid_date
    int paid_by "users.id"
    date return_date
    enum status "borrowed, overdue, returned"
  }
  school_calendar {
    tinyint id PK "selalu 1"
    json holidays "libur tambahan"
  }
  reminders {
    int id PK
    int loan_id FK, UK
    date scheduled
    varchar target
    text message
    varchar state
    varchar reason
    varchar provider_id
    int checked_by "users.id"
    timestamp updated_at
  }
  reminder_attempts {
    int id PK
    int loan_id FK
    varchar target
    varchar state
    varchar reason
    varchar provider_id
    timestamp attempted_at
  }
  attendance {
    int id PK
    int member_id FK
    date day "UK bersama member_id"
    datetime checked_at "WITA"
  }
```

Catatan ERD:

- Stok **total** tidak disimpan. Total = `stock` + `lost` + jumlah eksemplar pada pinjaman yang belum `returned`.
- `borrowings.status = overdue` berarti buku sudah diterima tetapi denda belum dilunasi (tampil sebagai **Menunggu pelunasan**). Status tampilan **Terlambat** dihitung dari `due_date` dan tanggal hari ini, bukan disimpan.
- Satu baris `borrowings` = satu judul. Peminjaman beberapa judul dalam satu konfirmasi menghasilkan beberapa baris dengan `borrow_date` dan `due_date` yang sama.
- Libur nasional bawaan ada di kode (`backend/src/utils/calendar.js`). Tabel `school_calendar` hanya menyimpan libur tambahan.
- Sampul bawaan ada di `frontend/src/assets/sampul-buku` dengan nama sesuai ISBN atau kode koleksi. `cover_image` hanya terisi untuk sampul unggahan.
- Skema dibuat oleh `npm run setup` (`backend/scripts/setup.js`). `backend/database.sql` hanya skema dasar.

## 7. State diagram

### 7.1 Pinjaman

```mermaid
stateDiagram-v2
  [*] --> Dipinjam: POST /loans (stok berkurang)
  Dipinjam --> Terlambat: hari ini > due_date
  Dipinjam --> Selesai: diterima tepat waktu (stok kembali)
  Terlambat --> MenungguPelunasan: diterima fisik, denda dibekukan
  MenungguPelunasan --> Selesai: pelunasan tunai sesuai denda (stok kembali)
  Selesai --> [*]
```

### 7.2 Pengingat WhatsApp

```mermaid
stateDiagram-v2
  [*] --> BelumTahu: percobaan dibuat
  [*] --> Dilewati: sudah masuk tanggal jatuh tempo
  BelumTahu --> Diproses: gateway menerima
  BelumTahu --> Gagal: gateway menolak
  Gagal --> BelumTahu: petugas kirim ulang
  Diproses --> Diterima: petugas cek di HP penerima
  BelumTahu --> Diterima: dicek manual setelah 2 menit
  Diterima --> [*]
  Dilewati --> [*]
```

## 8. Keterlacakan kebutuhan

| PRD v1 | Diagram | Implementasi utama |
|---|---|---|
| FR-01 Beranda dan katalog | UC 3.1 | `GET /catalog`, `frontend/src/pages/Public.jsx` |
| FR-02 Akun petugas | UC 3.1, 3.2, ERD | `POST /login` (batas gagal, scope sesi), `POST /logout`, `GET/POST /users`, `pages/Staff.jsx` |
| FR-03 Siswa dan kelas | UC 3.2, ERD | `/members`, `/classes`, `components/ClassDirectory.jsx` |
| FR-04 Excel siswa | UC 3.2 | `/members/template.xlsx`, `/members/import/*`, `/members/export.xlsx` |
| FR-05 Buku dan stok | UC 3.2, ERD | `/books`, `pages/Master.jsx` |
| FR-06 Excel dan sampul buku | UC 3.2 | `/books/import/*`, `/books/covers/*`, `utils/book-covers.js` |
| FR-07 Peminjaman | Activity 4.2, Sequence 5.2 | `POST /loans` (items), `pages/Circulation.jsx` |
| FR-08 Pinjaman aktif | UC 3.2, State 7.1 | `/loans/:id/extension`, `/calendar/holidays/:date`, `pages/ActiveLoans.jsx` |
| FR-09 Pengembalian dan denda | Activity 4.3, Sequence 5.3, State 7.1 | `POST /loans/:id/receive`, `POST /loans/:id/pay` |
| FR-10 WhatsApp | UC 3.3, Activity 4.4, Sequence 5.4, State 7.2 | `backend/src/reminders.js` |
| FR-11 Laporan | Activity 4.6 | `GET /reports`, `pages/Operations.jsx` (Reports) |
| FR-12 Presensi | Activity 4.1, Sequence 5.1, ERD | `POST /attendance`, `/attendance/export.xlsx`, halaman `/presensi` |
| FR-13 Scan ISBN | Activity 4.5, Sequence 5.5 | `GET /books/lookup`, `utils/isbn.js` |

Pengujian otomatis untuk alur di atas ada di `backend/test/library.test.js` (`npm test`).
