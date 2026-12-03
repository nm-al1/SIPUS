# PRD SIPUS Digital

**Versi 1.0 · 26 November 2026**  
**Mitra** Perpustakaan SMK Mutiara Ilmu Makassar  
**Status** Acuan implementasi dan demonstrasi proyek PBL

Dokumen ini merangkum kebutuhan produk SIPUS setelah revisi demo. Gunakan bagian aturan operasional untuk memahami keputusan sistem dan bagian kriteria penerimaan untuk menyiapkan demonstrasi atau pengujian ulang.

## Tujuan dan pengguna

SIPUS membantu petugas mencatat pinjaman dan pengembalian, menjaga stok per judul, menghitung denda, dan mencetak laporan. Siswa dapat memeriksa ketersediaan buku sebelum datang ke perpustakaan. Petugas memproses transaksi menggunakan NIS.

| Pengguna | Akses dan tanggung jawab |
| --- | --- |
| Siswa dan pengunjung | Membuka beranda, membaca aturan pinjam, mencari buku dan melihat stok dan lokasi rak tanpa akun, serta mengisi presensi kunjungan dengan NIS di monitor yang dibuka petugas. |
| Petugas perpustakaan | Masuk dengan email dan kata sandi. Mengelola siswa, kelas, buku, peminjaman, pengembalian, denda, pengingat, dan laporan. |
| Kepala sekolah | Menerima laporan yang disiapkan petugas. |

Lingkup versi ini mencakup katalog publik, presensi kunjungan, dan operasional petugas. Registrasi mandiri, reservasi daring, pembayaran daring, dan akun pimpinan berada di luar lingkup versi ini.

## Kebutuhan produk

| ID | Area | Perilaku yang dibutuhkan |
| --- | --- | --- |
| FR-01 | Beranda dan katalog | Beranda memuat identitas perpustakaan, tiga foto yang berganti otomatis, aturan pinjam, serta pencarian dengan hingga tiga hasil langsung. Katalog menampilkan enam judul per halaman dalam grid. Pencarian menerima judul, penulis, ISBN atau kode koleksi, kategori, dan rak. Pengunjung dapat menyaring kategori atau stok tersedia dan membuka detail buku. |
| FR-02 | Akun petugas | Petugas dapat masuk dan keluar. API petugas memeriksa token sesi. Sesi berlaku delapan jam dan dicabut saat petugas keluar. Akun berperan **admin** atau **petugas**. Hanya admin yang melihat menu Akun petugas, membuat akun (memilih peran), dan mengganti sandi akun lain; penggantian sandi mengeluarkan akun itu dari semua perangkat. Admin pertama dibuat lewat `node scripts/create-admin.js`; tidak ada pendaftaran publik. Login ditahan 15 menit setelah 10 kali gagal untuk email yang sama. |
| FR-03 | Siswa dan kelas | Petugas membuat kelas, mengganti nama kelas, dan memilih kelas saat menambah atau mengubah siswa. Dropdown pencarian kelas menampilkan jumlah siswa. Pilihan mencakup Semua Kelas dan, bila relevan, Belum Ada Kelas. Pencarian, filter status, dan paginasi sepuluh siswa per halaman mengikuti pilihan kelas. |
| FR-04 | Excel siswa | Petugas dapat mengunduh template, melihat pratinjau impor, menyimpan file yang valid, dan mengekspor seluruh hasil filter. Ekspor membagi data ke dalam worksheet per kelas. |
| FR-05 | Buku dan stok | Petugas dapat menambah, mengubah, dan mengarsipkan judul. Daftar menampilkan sampul, rak, total eksemplar, jumlah dipinjam, hilang, dan tersedia. Tabel menampilkan sepuluh judul per halaman. |
| FR-06 | Excel dan sampul buku | Petugas dapat mengunduh template buku, mengimpor dan mengekspor data buku, serta mengunggah sampul dari form atau melalui ZIP. Impor menampilkan pratinjau sebelum penyimpanan. |
| FR-07 | Peminjaman | Setelah verifikasi NIS, petugas menambah satu atau beberapa judul ke daftar pinjaman sementara lewat dropdown yang dapat dicari, mengisi jumlah tiap judul, dapat menghapus item yang salah pilih, dan melihat sisa kuota serta tanggal jatuh tempo secara langsung. Semua item disimpan dalam satu transaksi: jika satu judul gagal karena kuota atau stok, tidak ada yang tersimpan. Sistem memvalidasi status siswa, tunggakan, kuota, dan stok sebelum menyimpan. |
| FR-08 | Pinjaman aktif | Petugas dapat mencari pinjaman aktif, membaca tanggal pinjam dan batas kembali per transaksi, serta melihat pratinjau sebelum mengubah tambahan masa pinjam. Libur tambahan dikelola dari halaman ini. |
| FR-09 | Pengembalian dan denda | Petugas mencari transaksi berdasarkan kode pinjam, siswa, atau judul, mencatat penerimaan fisik, dan mengonfirmasi pembayaran tunai sesuai denda. Riwayat transaksi selesai tetap tersedia. Tabel menampilkan sepuluh transaksi per halaman. |
| FR-10 | WhatsApp | Sistem menjadwalkan pengingat melalui Fonnte. Petugas dapat melihat status dan alasan pengiriman, mencoba kembali pengiriman yang memenuhi syarat, dan menandai pesan diterima setelah dicek di ponsel penerima. |
| FR-11 | Laporan | Petugas dapat membuka laporan sirkulasi, inventaris, atau kehadiran dan mencetak ukuran A4. Laporan sirkulasi dan kehadiran mendukung filter rentang tanggal. Cetakan mencakup seluruh hasil filter dan mengulang kop resmi SMKS Mutiara Ilmu (logo Provinsi Sulawesi Selatan dan Yayasan Mutiara Ilmu Hikmah) pada setiap halaman. |
| FR-12 | Presensi kunjungan | Petugas membuka monitor presensi dengan login khusus monitor; sesi ini hanya bisa mencatat kehadiran dan tidak membuka ruang petugas. Siswa aktif memindai kartu atau mengetik NIS, lalu sistem menampilkan nama, kelas, dan jam kedatangan. Satu siswa tercatat sekali per hari. Petugas melihat rekap kehadiran per tanggal di Laporan dan mengunduhnya sebagai Excel. |
| FR-13 | Scan ISBN | Petugas memindai barcode ISBN atau mengetik ISBN/kode koleksi di Buku dan Stok. Buku yang sudah terdaftar langsung terbuka beserta stoknya. ISBN yang belum terdaftar mengisi form tambah buku dari data Open Library atau Google Books jika tersedia, termasuk sampul. Pemilihan buku di Peminjaman juga menerima hasil scan ISBN. |

## Aturan peminjaman dan pengembalian

- **Kuota.** Maksimal tiga eksemplar yang masih dipegang per siswa, dijumlahkan dari seluruh transaksi aktif. Satu transaksi mencatat satu judul dan dapat berisi beberapa eksemplar. Pengembalian dicatat untuk seluruh eksemplar dalam transaksi tersebut.
- **Kelayakan.** Siswa harus aktif. Pinjaman baru diblokir jika ada transaksi terbuka yang telah melewati jatuh tempo atau memiliki denda belum lunas, meskipun masih ada kuota.
- **Masa pinjam.** Lima hari sekolah. Hari pinjam dihitung sebagai hari pertama jika termasuk hari sekolah. Sabtu, Minggu, libur nasional yang tercatat, dan libur tambahan dilewati. Setiap transaksi memiliki tanggal jatuh tempo sendiri.
- **Perpanjangan.** Petugas dapat mengubah jumlah tambahan hari sekolah pada transaksi tertentu selama buku masih dipegang dan tanggal jatuh tempo belum lewat. Nilai nol menghapus tambahan. Sistem menampilkan batas kembali baru sebelum perubahan disimpan.
- **Libur mendadak.** Petugas menambah, mengubah, atau menghapus libur tambahan di Pinjaman Aktif. Perubahan kalender menghitung ulang batas kembali pinjaman aktif yang belum melewati jatuh tempo dan memperbarui jadwal pengingat yang masih dapat dijadwalkan ulang. Daftar libur nasional bawaan pada kode mencakup 2026 dan 2027.
- **Denda dan stok.** Denda Rp2.000 × jumlah eksemplar × jumlah hari sekolah keterlambatan. Denda berhenti bertambah saat petugas mencatat penerimaan fisik. Jika denda nol, transaksi langsung selesai dan stok kembali tersedia. Jika ada denda, transaksi dan stok baru dituntaskan setelah pelunasan dikonfirmasi. Stok berkurang saat pinjaman berhasil dibuat.

**Contoh pinjam pada hari berbeda.** Siswa meminjam satu buku pada Senin dan satu buku lain pada Kamis. Sisa kuotanya satu eksemplar, tetapi ia tetap ditolak jika pinjaman Senin telah melewati jatuh tempo. Pinjaman Kamis mengikuti tanggalnya sendiri. Siswa dapat meminjam lagi setelah transaksi yang bermasalah selesai dan masih ada kuota serta stok. Jika Rabu ditetapkan sebagai libur dan hari lain tetap hari sekolah, buku yang dipinjam Senin jatuh tempo Senin berikutnya, sedangkan buku yang dipinjam Kamis jatuh tempo Rabu berikutnya.

## Kelas Excel dan sampul buku

- Kelas memiliki ID tetap dan nama unik. Saat migrasi data siswa lama, perbedaan kapitalisasi dan spasi disatukan. Siswa dengan kelas kosong tampil di **Belum Ada Kelas** sampai petugas memilih kelasnya. Penggantian nama kelas berlaku pada data siswa, pinjaman yang menampilkan kelas, dan ekspor.
- Template siswa memakai kolom **NIS**, **Nama**, **Kelas**, **Nomor WA**, **Pemilik Nomor**, dan **Status**. Nomor dapat milik siswa atau wali. Template terbaru memerlukan nomor valid dan otomatis mencatat pengingat siap untuk nomor tersebut.
- Pratinjau impor siswa menampilkan worksheet dan nomor baris yang perlu diperbaiki. Jika kelas belum ada, petugas memperbaiki ejaan atau membuat kelas di SIPUS lalu memeriksa file lagi. Satu baris tidak valid mencegah penyimpanan seluruh impor. Data siswa yang sudah ada dicocokkan berdasarkan NIS.
- Buku pada impor Excel dicocokkan berdasarkan ISBN atau kode koleksi. Sampul unggahan memakai JPG, PNG, atau WebP. Untuk unggahan massal, nama gambar di ZIP mengikuti kode koleksi, misalnya `BK-001.jpg`. Sampul yang diunggah tersimpan di `backend/uploads/sampul-buku`. Sampul bawaan proyek berada di `frontend/src/assets/sampul-buku`.

## Pengingat WhatsApp

Pengingat dijadwalkan satu hari sekolah sebelum jatuh tempo, mulai pukul 09.00 WITA. Pinjaman harus masih aktif, buku belum diterima, dan siswa aktif dengan nomor tujuan yang siap menerima pengingat. Server perlu berjalan dan perangkat pengirim perlu terhubung ke Fonnte.

Status **Diproses** mencatat respons dari gateway. Status **Diterima** dicatat setelah pesan diperiksa pada ponsel penerima. Penjadwal melewati pesan yang terlambat diproses setelah memasuki tanggal jatuh tempo. Pengujian demo memakai nomor penerima yang telah menyetujui pengiriman.

## Kebutuhan kualitas dan lingkungan

- Data siswa, nomor WhatsApp, riwayat pinjaman, dan laporan hanya tersedia di area petugas. Katalog publik menampilkan informasi koleksi. Halaman presensi hanya menampilkan nama dan kelas siswa yang NIS-nya dimasukkan.
- Validasi stok, kuota, dan tunggakan dilaksanakan di server. Penyimpanan transaksi dan perubahan stok dilakukan bersama. Pengulangan aksi pengembalian terhadap transaksi yang sudah selesai tidak boleh menambah stok lagi.
- Paginasi menyediakan nomor halaman untuk berpindah langsung. Tampilan publik menyesuaikan lebar layar. GSAP menggerakkan foto beranda, Motion menggerakkan hasil pencarian dan dialog, serta Lenis menangani scroll beranda. Animasi mengikuti preferensi Kurangi Gerakan.
- Frontend menggunakan React, Vite, dan Tailwind CSS dengan tema biru langit. Backend menggunakan Node.js, Express, dan MySQL. Di laptop, server berjalan di 127.0.0.1 sehingga monitor presensi tersambung ke komputer itu. Versi online berjalan di Vercel dengan database TiDB Cloud (lihat DEPLOY-VERCEL.md), sehingga monitor cukup memakai browser yang terhubung ke internet. Pencarian ISBN ke internet memerlukan koneksi; tanpa koneksi, petugas mengisi data buku secara manual. Uji lokal dapat memakai data demo. Saat memindahkan instalasi, salin database bersama folder unggahan sampul.

## Kriteria penerimaan untuk demo

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Pengunjung mencari koleksi dengan lebih dari enam hasil | Grid memperlihatkan enam judul per halaman dan nomor halaman dapat dipilih. Detail buku memuat stok dan lokasi rak. |
| Siswa masih memegang dua eksemplar | Sistem menerima satu eksemplar tambahan jika siswa layak dan stok cukup. Permintaan yang melewati tiga eksemplar ditolak tanpa perubahan stok. |
| Dua pinjaman berbeda hari dan satu lewat jatuh tempo | Pinjaman baru ditolak walaupun kuota masih tersisa. Catat penerimaan fisik dan lunasi denda transaksi yang bermasalah. Pinjaman lainnya mengikuti batas kembali sendiri. |
| Petugas menetapkan Rabu sebagai libur tambahan | Hari Rabu dilewati dalam penghitungan pinjaman yang terdampak. Perpanjangan satu transaksi dapat diuji terpisah. |
| Satu kelas memiliki 20 siswa yang cocok dengan filter | Tampilan memuat sepuluh siswa per halaman. Ekspor mencakup semua 20 hasil. Ubah nama kelas dan pastikan nama baru tercantum pada data siswa dan ekspor. |
| Excel siswa memiliki satu baris dengan kelas yang belum ada | Pratinjau menunjukkan worksheet dan nomor baris. Seluruh impor ditahan sampai file valid. |
| Petugas mengisi sampul dari form dan ZIP | Sampul yang tersimpan muncul di Buku dan Stok serta katalog sesuai kode koleksi. |
| Pinjaman memenuhi syarat pengingat | Pesan masuk pada nomor uji. Petugas memeriksa isi pesan dan mencatat penerimaan setelah bukti di ponsel terlihat. |
| Laporan sirkulasi menghasilkan beberapa halaman | Cetak atau simpan PDF ukuran A4. Setiap halaman memuat kop sekolah dan seluruh baris yang sesuai filter tercetak. |
| Siswa aktif mengisi presensi dua kali pada hari yang sama | Kunjungan pertama tercatat dengan jam kedatangan. Kunjungan kedua menampilkan "Sudah tercatat hari ini" tanpa baris baru. NIS nonaktif atau tidak dikenal ditolak. |
| Petugas membuka laporan kehadiran hari ini | Daftar memuat NIS, nama, kelas, dan jam. Unduh Excel berisi baris yang sama. |
| Petugas memindai ISBN buku yang sudah terdaftar dan yang belum | Buku terdaftar terbuka dengan stoknya. Buku baru membuka form tambah yang terisi dari data internet jika tersedia, atau kosong dengan ISBN terisi jika tidak. |

Tabel ini adalah daftar pemeriksaan penerimaan. Gunakan data dummy saat membagikan tangkapan layar atau hasil ekspor untuk keperluan kelas.

## Referensi proyek

- [PRD rancangan awal](PRD_SIPUS_Digital.md)
- [UML proyek](UML_SIPUS_Digital.md)
- [Panduan menjalankan demo](DEMO-DOSEN.md)
- [Panduan pengingat Fonnte](FONNTE-DEMO.md)
- [Setup aplikasi dan penyimpanan sampul](../README.md)
