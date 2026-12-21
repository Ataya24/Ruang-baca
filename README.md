# Ruang Baca Kampus

Aplikasi web perpustakaan komunitas mahasiswa yang dibangun dengan React 19, React Router 8, Vite 8, Tailwind CSS v4, Express 5, dan PostgreSQL. Pengunjung dapat menelusuri katalog buku beserta kode raknya, memesan slot Ruang Diskusi, menghitung batas jatuh tempo peminjaman, melihat agenda Klub Baca Jumat sore, membaca foto galeri ruang baca, serta memakai alat bantu di Pojok Belajar. Pengurus perpustakaan dapat mengelola seluruh data dan riwayat peminjaman buku melalui panel admin berbasis login JWT.

## Teknologi yang digunakan

| Bagian | Pustaka / alat |
| --- | --- |
| Antarmuka & komponen | React 19 (`react`, `react-dom`) |
| Routing | React Router 8 (`react-router` dengan `BrowserRouter`) |
| Bundler | Vite 8 (`@vitejs/plugin-react`, proxy `/api` ke `http://localhost:3000`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Sistem desain | Struktur modular ala IBM Design System (sudut `0px`, garis 1px) dengan palet Forest `#183D32`, Sand `#D8C6A5`, Ivory `#F7F5EF`, Charcoal `#292D2A`, dan White `#FFFFFF` (lihat `DESIGN.md`) |
| Tipografi | `IBM Plex Sans` (judul dan teks antarmuka) serta `IBM Plex Mono` (kode rak, ISBN, jam/slot, dan label metadata) |
| Ikon | `lucide-react` |
| Tanggal & waktu | `date-fns` (lokal Indonesia, zona waktu `Asia/Jakarta` / WIB) |
| Backend REST API | Express 5 (`express`, `cors`, `dotenv`) |
| Basis data | PostgreSQL (`pg`) |
| Autentikasi & keamanan | JWT (`jsonwebtoken`) dan hash kata sandi (`bcryptjs`) |

## Navigasi dan rute halaman

Aplikasi memakai `BrowserRouter` di `src/main.jsx`. Setiap rute publik merender halaman profil perpustakaan, lalu komponen `RouteEffects` di `src/App.jsx` memperbarui `document.title` dan menggulir halaman ke bagian yang dituju. Saat pengguna menggulir halaman, hook `useActiveSection` di `src/components/layout/useActiveSection.js` menyorot tautan header sesuai section yang sedang berada di area baca dan menambahkan `aria-current="location"`. Alamat URL di luar daftar rute menampilkan halaman `404` (`NotFoundPage`).

| Rute | Bagian halaman (`id`) | Isi utama |
| --- | --- | --- |
| `/` | `#beranda` | Ringkasan koleksi dari `/api/katalog` (fallback lokal jika server belum merespons), foto utama (`public/img/lib_asset1.jpg`), lokasi `Gedung Pustaka Utama, Lantai 1`, jam buka, dan akses cepat ke katalog serta booking |
| `/layanan` | `#layanan` | Daftar bernomor tiga fasilitas gratis bagi mahasiswa pemilik KTM aktif |
| `/katalog` | `#katalog` | Pencarian koleksi buku, filter kategori, dan modal detail buku dari PostgreSQL |
| `/pojok-belajar` | `#pojok-belajar` | Penghitung halaman harian, daftar rencana baca tersimpan di DB, dan rekomendasi mingguan |
| `/booking` | `#booking` | Formulir pemesanan Ruang Diskusi terhubung ke DB dan kalkulator jatuh tempo |
| `/klub-baca` | `#klub-baca` | Jadwal diskusi buku terbuka setiap Jumat pukul 16.00 sampai 18.00 WIB dari DB |
| `/faq` | `#faq` | Jawaban seputar keanggotaan, peminjaman, denda, dan aturan ruang |
| `/galeri` | `#galeri` | Galeri foto 4x1 yang tersinkronisasi dengan database, deskripsi opsional, dan pratinjau penuh (`<dialog>`) |
| `/kontak` | `#kontak` | Alamat gedung (`Gedung Pustaka Utama, Lantai 1`), status jam operasional WIB, tombol salin alamat, dan kontak pengurus |
| `/admin` | - | Halaman login JWT dan panel manajemen pengurus (tidak ditampilkan di navbar) |
| `*` | - | Halaman 404 dengan tombol kembali ke `/` atau `/katalog` |

### Shortcut dan kredensial panel admin

Tautan menuju `/admin` disembunyikan dari bilah navigasi atas dan menu seluler. Ada dua cara untuk membuka halaman login admin:

1. Ketik kata `admin` pada papan ketik dari halaman mana saja (selama kursor tidak sedang berada di dalam `input`, `textarea`, `select`, atau elemen yang dapat disunting).
2. Buka alamat `http://localhost:5173/admin` secara langsung di peramban.

Kredensial awal yang dibuat otomatis oleh `ensureDefaultAdmin()` di `server/index.js` saat tabel `public.admin_users` masih kosong:

| Kolom | Nilai bawaan | Keterangan |
| --- | --- | --- |
| Username | `admin` | Akun default pengurus perpustakaan |
| Kata sandi | `admin12345` | Berlaku jika `ADMIN_DEFAULT_PASSWORD` belum diatur di `.env` |

Setelah mengisi username dan kata sandi, klik tombol **Masuk**. Jika `ADMIN_DEFAULT_PASSWORD` diisi di `.env` sebelum server dijalankan pertama kali, gunakan nilai dari `.env` tersebut. Ganti `ADMIN_DEFAULT_PASSWORD` dan `JWT_SECRET` di `.env` sebelum aplikasi dipakai di luar lingkungan lokal.

Token JWT disimpan di `localStorage` dengan kunci `ruang_baca_admin_token` dan berlaku selama 8 jam. Klik tombol **Keluar** di panel admin untuk menghapus sesi dari peramban.

## Fitur per bagian

### Katalog buku dan tautan langsung

Pengunjung dapat mencari buku berdasarkan judul, nama penulis, atau kode rak, lalu menyaring daftar lewat chip kategori (`Semua`, `Kuliah`, `Novel`, `Jurnal`). Data diambil dari `GET /api/katalog` dengan state loading berteks, pesan galat beserta tombol coba lagi, dan tampilan kosong saat filter tidak menemukan hasil.

- Saat kartu buku diklik, elemen `<dialog>` menampilkan sinopsis, lokasi rak, penerbit, tahun terbit, jumlah halaman, ISBN (disembunyikan otomatis bila kosong), tombol tanya via WhatsApp, serta perkiraan tanggal kembali untuk buku yang sedang dipinjam.
- Modal mendukung perpindahan ke buku sebelumnya atau berikutnya sesuai hasil filter aktif, dan dapat ditutup dengan tombol `Escape` maupun klik di luar kotak dialog.
- Hook `useBookModal` menyinkronkan buku terpilih dengan hash `#buku-{id}` (contoh: `/katalog#buku-dasar-dasar-algoritma`), sehingga tautan dari bagian Klub Baca dan Pojok Belajar langsung membuka detail buku terkait.

### Pojok Belajar

Bagian ini berada tepat setelah katalog buku dan memuat tiga alat bantu:

- Penghitung halaman (`src/components/study/ReadingCounter.jsx`) mencatat jumlah halaman yang dibaca hari ini terhadap target 30 halaman, dilengkapi bilah progres serta tombol `-1`, `+1 halaman`, `+5`, dan `Reset`.
- Daftar rencana baca (`src/components/study/ReadingTodoList.jsx`) kosong secara default dan tersimpan di tabel `public.rencana_baca` lewat `GET`, `POST`, `PATCH`, dan `DELETE /api/rencana-baca`, dengan validasi input kosong, rasio tugas selesai, serta fallback kosong bila server database belum merespons.
- Rekomendasi bacaan minggu ini (`src/components/study/BookRecommendations.jsx`) mengambil data dari `GET /api/rekomendasi` dengan pembatalan request melalui `AbortController`, kerangka muat (skeleton), pesan galat dengan tombol coba lagi, tampilan kosong per kategori, dan tautan langsung ke detail buku di katalog.

### Booking Ruang Diskusi dan kalkulator jatuh tempo

Formulir pemesanan menyediakan 6 slot berdurasi 2 jam (`08.00` sampai `20.00 WIB`, Senin sampai Jumat) untuk kelompok 4 sampai 8 orang hingga 30 hari ke depan.

- Ketersediaan slot dimuat dari `GET /api/booking` dan ditandai berdasarkan status tersedia, sudah dipesan, dipakai sesi Klub Baca setiap Jumat pukul `16.00`, sudah lewat di zona WIB, atau tutup pada akhir pekan.
- Saat formulir dikirim, booking disimpan langsung ke PostgreSQL melalui `POST /api/booking` dengan status awal `menunggu` untuk diverifikasi di panel admin. Basis data menjaga konsistensi lewat partial unique index agar dua kelompok tidak dapat memesan tanggal dan slot yang sama (`409 Conflict`). Slot yang ditolak atau dibatalkan admin otomatis tersedia kembali.
- Di kolom pendamping, kalkulator jatuh tempo (`src/components/booking/DueDateCalculator.jsx`) menghitung tanggal pengembalian 14 hari, batas perpanjangan satu kali hingga 28 hari, sisa hari pinjam, atau denda keterlambatan Rp1.000 per hari per buku.

### Jadwal Klub Baca dan Galeri 4x1

- Jadwal Klub Baca (`src/components/home/ClubSchedule.jsx`) mengambil agenda aktif dari `GET /api/klub-baca` dengan state loading dan fallback lokal, menghitung tanggal hari Jumat terdekat di zona WIB lewat `src/lib/dates.js`, memberi penanda pada sesi terdekat, dan menautkan judul buku ke katalog.
- Galeri (`src/components/home/Gallery.jsx`) menggunakan grid 4x1 (`lg:grid-cols-4`) dan mengambil data langsung dari `GET /api/galeri` tanpa array foto statis. Galeri menyinkronkan ulang data saat jendela peramban kembali aktif (`focus`), menampilkan deskripsi hanya jika diisi oleh admin, serta menyediakan state loading, error dengan tombol coba lagi, dan empty state.

### Panel admin dan riwayat peminjaman buku

Halaman `src/pages/AdminPage.jsx` dilindungi autentikasi JWT (`src/lib/auth.js`) dengan masa berlaku token 8 jam. Setelah login melalui `POST /api/auth/login`, pengurus memiliki lima tab manajemen:

1. Peminjaman buku: mencatat peminjaman baru (`POST /api/peminjaman`), memfilter riwayat (`Semua`, `Dipinjam`, `Dikembalikan`), dan menandai pengembalian (`PATCH /api/peminjaman/:id/kembali`). Pencatatan dan pengembalian berjalan dalam transaksi PostgreSQL sehingga kolom `status` dan `tanggal_kembali` di `katalog_buku` selalu sinkron.
2. Katalog buku: menambah koleksi baru dan menghapus buku (penghapusan ditolak dengan status `409` jika buku masih memiliki riwayat peminjaman).
3. Booking ruang: melihat seluruh riwayat booking (`GET /api/admin/booking`), memfilter status (`Semua`, `Menunggu`, `Disetujui`, `Ditolak`, `Selesai`), serta menyetujui, menolak, atau menandai selesai. Booking yang ditolak otomatis membebaskan slot agar dapat dipesan kelompok lain.
4. Rekomendasi & Klub Baca: menambah dan menghapus rekomendasi bacaan mingguan serta agenda Klub Baca.
5. Galeri: mengunggah foto melalui pemilih file (`Choose File`, format JPG/PNG/WebP/GIF maks. 5 MB yang otomatis disimpan ke `public/img/`), mengedit, mengurutkan, menghapus foto, serta menambah atau menghapus deskripsi per foto melalui tombol `Edit` dan `Hapus deskripsi`.

## Basis data PostgreSQL dan REST API

Skema 8 tabel PostgreSQL berada di `server/schema.sql`. File tersebut berisi definisi `CREATE TABLE IF NOT EXISTS` dan indeks pendukung tanpa data awal (`INSERT`).

| Tabel | Fungsi |
| --- | --- |
| `public.katalog_buku` | Daftar koleksi buku, kategori, status, tanggal kembali, metadata, dan kode rak |
| `public.rekomendasi_baca` | Kurasi bacaan mingguan dengan constraint `UNIQUE (judul)` |
| `public.booking_ruang` | Pemesanan slot Ruang Diskusi (status awal `menunggu`) dengan partial unique index pada `(tanggal, slot)` selama belum ditolak atau dibatalkan |
| `public.jadwal_klub_baca` | Agenda mingguan Klub Baca dengan relasi opsional `buku_id` ke `katalog_buku` |
| `public.rencana_baca` | Daftar rencana baca di Pojok Belajar |
| `public.admin_users` | Akun admin untuk autentikasi JWT (`password_hash` di-hash dengan `bcryptjs`) |
| `public.peminjaman_buku` | Riwayat peminjaman dan pengembalian buku dengan foreign key ke `katalog_buku` |
| `public.galeri_foto` | Data foto galeri, caption, alt text, deskripsi opsional, dan urutan tampil |

### Ringkasan endpoint REST API

Endpoint bertanda *(admin)* mewajibkan header `Authorization: Bearer <token>`.

| Method | Endpoint | Akses | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Publik | Verifikasi kredensial admin dan terbitkan token JWT |
| `GET` | `/api/auth/me` | Admin | Memeriksa sesi admin aktif |
| `GET` | `/api/katalog` | Publik | Ambil daftar buku (opsional `?kategori=`) |
| `POST` | `/api/katalog` | Admin | Tambah buku baru ke katalog |
| `DELETE` | `/api/katalog/:id` | Admin | Hapus buku dari katalog |
| `GET` | `/api/peminjaman` | Admin | Ambil riwayat peminjaman (opsional `?status=`) |
| `POST` | `/api/peminjaman` | Admin | Catat peminjaman baru dan ubah status buku menjadi `dipinjam` |
| `PATCH` | `/api/peminjaman/:id/kembali` | Admin | Tandai buku kembali dan ubah status buku menjadi `tersedia` |
| `GET` | `/api/rekomendasi` | Publik | Ambil daftar rekomendasi bacaan (opsional `?kategori=`) |
| `POST` | `/api/rekomendasi` | Admin | Tambah rekomendasi bacaan |
| `DELETE` | `/api/rekomendasi/:id` | Admin | Hapus rekomendasi bacaan |
| `GET` | `/api/booking` | Publik | Ambil slot terisi (status selain `dibatalkan` dan `ditolak`, opsional `?tanggal=YYYY-MM-DD`) |
| `GET` | `/api/admin/booking` | Admin | Ambil seluruh daftar booking termasuk `menunggu`, `disetujui`, `ditolak`, dan `selesai` (opsional `?status=`) |
| `POST` | `/api/booking` | Publik | Simpan booking baru dengan status `menunggu` (`409` jika slot sudah terisi) |
| `PATCH` | `/api/booking/:id` | Admin | Ubah status booking (`menunggu`, `disetujui`, `ditolak`, `selesai`, `dibatalkan`) |
| `GET` | `/api/klub-baca` | Publik | Ambil jadwal Klub Baca aktif |
| `POST` | `/api/klub-baca` | Admin | Tambah jadwal Klub Baca |
| `DELETE` | `/api/klub-baca/:id` | Admin | Hapus jadwal Klub Baca |
| `GET` | `/api/rencana-baca` | Publik | Ambil daftar rencana baca |
| `POST` | `/api/rencana-baca` | Publik | Tambah rencana baca baru |
| `PATCH` | `/api/rencana-baca/:id` | Publik | Perbarui status selesai rencana baca |
| `DELETE` | `/api/rencana-baca/:id` | Publik | Hapus rencana baca |
| `GET` | `/api/galeri` | Publik | Ambil daftar foto galeri aktif |
| `POST` | `/api/galeri` | Admin | Unggah foto galeri baru ke `public/img/` (JPG/PNG/WebP/GIF, maks. 5 MB) |
| `PATCH` | `/api/galeri/:id` | Admin | Ubah foto galeri (ganti file opsional), urutan, atau tambah/kosongkan deskripsi |
| `DELETE` | `/api/galeri/:id` | Admin | Hapus foto galeri |

## Navigasi, header interaktif, dan aksesibilitas

- Header (`src/components/layout/Navbar.jsx`) menampilkan lencana status `Buka`/`Tutup` berdasarkan waktu WIB (diperbarui tiap 60 detik dan saat jendela kembali fokus) serta menyorot tautan section aktif saat pengguna menggulir halaman lewat `useActiveSection`.
- Seluruh kontrol interaktif memakai elemen HTML asli (`<button>`, `<a href>`, `<select>`, `<dialog>`, `<details>`, `<summary>`) dengan `cursor: pointer` pada kondisi aktif dan `cursor: not-allowed` saat nonaktif.
- Navigasi papan ketik didukung dengan tautan lompat ke `#konten-utama`, urutan tab yang mengikuti tata letak visual, indikator `focus-visible` kontras tinggi (dengan outline putih pada header/footer gelap), serta penutupan menu seluler dan dialog menggunakan tombol `Escape`. Saat menu seluler ditutup dengan `Escape`, fokus dikembalikan ke tombol menu.
- Setiap input formulir memiliki `<label htmlFor>` yang terlihat, pesan kesalahan tertulis (tidak mengandalkan warna saja), dan atribut `aria-invalid` serta `aria-describedby`.
- Perubahan konten dinamis diumumkan melalui `aria-live`, `role="status"`, atau `role="alert"`. Transisi antarmuka menghormati preferensi `prefers-reduced-motion: reduce`.
- Tampilan data (katalog, rekomendasi, jadwal klub baca, rencana baca, dan galeri) menyertakan state loading berteks, pesan error dengan aksi pemulihan (`Coba lagi`), dan pesan kondisi kosong.
- Status warna seperti `Tersedia`/`Dipinjam` dan `Buka`/`Tutup` selalu dipasangkan dengan teks dan penanda visual agar tidak bergantung pada warna semata.

## Struktur folder

```text
Ruang-baca/
├── public/
│   └── img/
│       └── lib_asset1.jpg
├── server/
│   ├── db.js                          # Pool koneksi PostgreSQL dari .env
│   ├── index.js                       # Server Express 5, REST API, dan middleware JWT
│   └── schema.sql                     # Skema 8 tabel PostgreSQL
├── src/
│   ├── components/
│   │   ├── booking/
│   │   │   ├── BookingForm.jsx
│   │   │   ├── BookingSection.jsx
│   │   │   ├── DueDateCalculator.jsx
│   │   │   ├── SlotPicker.jsx
│   │   │   ├── buildWhatsAppUrl.js
│   │   │   └── useBookingForm.js
│   │   ├── books/
│   │   │   ├── BookCard.jsx
│   │   │   ├── BookModal.jsx
│   │   │   ├── BookStatus.jsx
│   │   │   ├── CatalogSection.jsx
│   │   │   └── useBookModal.js
│   │   ├── home/
│   │   │   ├── ClubSchedule.jsx
│   │   │   ├── Contact.jsx
│   │   │   ├── Faq.jsx
│   │   │   ├── Gallery.jsx
│   │   │   ├── Hero.jsx
│   │   │   └── Services.jsx
│   │   ├── layout/
│   │   │   ├── Footer.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── Section.jsx
│   │   │   └── useActiveSection.js
│   │   ├── study/
│   │   │   ├── BookRecommendations.jsx
│   │   │   ├── ReadingCounter.jsx
│   │   │   ├── ReadingTodoList.jsx
│   │   │   └── StudyCornerSection.jsx
│   │   └── ui/
│   │       ├── Badge.jsx
│   │       ├── Button.jsx
│   │       └── Chip.jsx
│   ├── config/
│   │   ├── room.js                    # Aturan jam, kuota anggota, dan nomor WhatsApp
│   │   └── site.js                    # Identitas situs, rute navigasi, dan media sosial
│   ├── data/
│   │   ├── bookings.js                # Fallback jadwal slot Ruang Diskusi
│   │   ├── books.js                   # Fallback data katalog buku
│   │   ├── faq.js                     # Daftar pertanyaan dan jawaban umum
│   │   └── schedule.js                # Fallback jadwal Klub Baca
│   ├── lib/
│   │   ├── auth.js                    # Penyimpanan token admin dan helper authFetch
│   │   ├── availability.js            # Penentu status ketersediaan slot diskusi
│   │   └── dates.js                   # Utilitas tanggal dan jam zona waktu WIB
│   ├── pages/
│   │   └── AdminPage.jsx              # Halaman login dan panel CRUD pengurus
│   ├── App.jsx                        # Definisi Routes, RouteEffects, dan shortcut admin
│   ├── index.css                      # Token tema Tailwind v4, font, dan gaya dasar
│   └── main.jsx                       # Entry point React dengan BrowserRouter
├── .env                               # Variabel koneksi PostgreSQL dan JWT (tidak di-commit)
├── DESIGN.md                          # Arah desain, palet warna, tipografi, dan aturan elevasi
├── index.html
├── package.json
└── vite.config.js
```

## Menjalankan proyek secara lokal

Pastikan Node.js, `npm`, dan PostgreSQL sudah terpasang.

1. Pasang dependensi proyek:
   ```bash
   npm install
   ```

2. Buat tabel di PostgreSQL (misalnya lewat SQL Editor di DBeaver) dengan menjalankan seluruh isi `server/schema.sql`.

3. Sesuaikan variabel lingkungan pada file `.env` di root proyek agar cocok dengan koneksi PostgreSQL Anda:
   ```env
   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=nama_database_anda
   PGUSER=postgres
   PGPASSWORD=password_postgres_anda
   PORT=3000
   JWT_SECRET=ganti-dengan-string-acak-yang-aman
   ADMIN_DEFAULT_PASSWORD=ganti-dengan-kata-sandi-admin
   ```
   Jika tabel `public.admin_users` masih kosong saat backend dijalankan pertama kali, server membuat akun awal dengan username `admin` dan kata sandi dari `ADMIN_DEFAULT_PASSWORD` (atau `admin12345` jika variabel tersebut belum diisi).

4. Jalankan backend API dan frontend Vite pada dua terminal terpisah:
   ```bash
   # Terminal 1: backend Express + PostgreSQL
   npm run api

   # Terminal 2: frontend React + Vite
   npm run dev
   ```
   Buka `http://localhost:5173/` di peramban. Semua permintaan `/api/...` diteruskan ke `http://localhost:3000` oleh proxy Vite. Untuk memastikan koneksi database berjalan, buka `http://localhost:3000/api/katalog` dan periksa respons JSON dari PostgreSQL.

5. Perintah build, pengujian build, dan pratinjau produksi:
   ```bash
   npm run build
   npm test
   npm run preview
   ```
   Skrip `npm test` menjalankan `npm run build` untuk memastikan bundel produksi terbentuk tanpa galat.

## Catatan sebelum rilis

- Ganti nomor WhatsApp dummy `6280000000000` di `src/config/room.js` dengan nomor resmi pengelola.
- Ganti data placeholder `[Nama Penulis]`, `[Tim Editorial]`, dan `[Nama Moderator]` pada file fallback `src/data/` dengan data asli perpustakaan bila masih digunakan.
- Isi `JWT_SECRET` dan `ADMIN_DEFAULT_PASSWORD` di `.env` dengan nilai yang kuat, dan pastikan file `.env` tidak di-commit ke repositori.

## Mengubah data dan konfigurasi

| Pengaturan atau data | Lokasi pengelolaan |
| --- | --- |
| Nomor WhatsApp pengelola, jam operasional, kuota anggota, dan slot | `src/config/room.js` |
| Nama situs, alamat gedung, email, rute navigasi, dan media sosial | `src/config/site.js` |
| Pertanyaan dan jawaban pada bagian FAQ | `src/data/faq.js` |
| Data katalog, riwayat peminjaman, booking ruang, rekomendasi, Klub Baca, dan galeri | PostgreSQL (`server/schema.sql`) atau panel `/admin` |
| Data fallback lokal ketika server API belum merespons | `src/data/books.js`, `src/data/bookings.js`, `src/data/schedule.js` |
| Arah desain, token warna, ukuran sudut, dan konfigurasi font | `DESIGN.md`, `src/index.css`, dan `index.html` |
