# Ruang Baca Kampus

Aplikasi web perpustakaan komunitas mahasiswa yang dibuat dengan React 19, React Router 8, Vite 8, dan Tailwind CSS v4. Pengunjung dapat menelusuri koleksi buku beserta kode raknya, memeriksa jadwal dan memesan slot Ruang Diskusi lewat WhatsApp, menghitung batas jatuh tempo peminjaman, melihat agenda Klub Baca Jumat sore, serta memakai alat bantu belajar di Pojok Belajar.

## Teknologi yang digunakan

| Bagian | Pustaka / alat |
| --- | --- |
| Antarmuka & komponen | React 19 (`react`, `react-dom`) |
| Routing | React Router 8 (`react-router` dengan `BrowserRouter`) |
| Bundler | Vite 8 (`@vitejs/plugin-react`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Tipografi | Newsreader (judul serif) dan Plus Jakarta Sans (teks antarmuka) |
| Ikon | `lucide-react` |
| Tanggal & waktu | `date-fns` (lokal Indonesia, zona waktu `Asia/Jakarta` / WIB) |

## Navigasi dan rute halaman

Aplikasi memakai `BrowserRouter` di `src/main.jsx`. Setiap rute utama merender halaman profil perpustakaan, lalu komponen `RouteEffects` di `src/App.jsx` memperbarui `document.title` dan menggulir halaman ke bagian yang dituju. Alamat URL di luar daftar rute menampilkan halaman `404` (`NotFoundPage`).

| Rute | Bagian halaman (`id`) | Isi utama |
| --- | --- | --- |
| `/` | `#beranda` | Ringkasan koleksi, jam buka, dan akses cepat ke katalog serta booking |
| `/layanan` | `#layanan` | Daftar bernomor tiga fasilitas gratis bagi mahasiswa pemilik KTM aktif |
| `/katalog` | `#katalog` | Pencarian 12 koleksi buku, filter kategori, dan modal detail buku |
| `/pojok-belajar` | `#pojok-belajar` | Penghitung halaman harian, daftar rencana baca, dan rekomendasi mingguan |
| `/booking` | `#booking` | Formulir pemesanan Ruang Diskusi dan kalkulator jatuh tempo |
| `/klub-baca` | `#klub-baca` | Jadwal diskusi buku terbuka setiap Jumat pukul 16.00 sampai 18.00 WIB |
| `/faq` | `#faq` | Jawaban seputar keanggotaan, peminjaman, denda, dan aturan ruang |
| `/galeri` | `#galeri` | Tiga foto area ruang baca dengan pratinjau ukuran penuh (`<dialog>`) |
| `/kontak` | `#kontak` | Alamat gedung, status jam operasional WIB, tombol salin alamat, dan kontak pengurus |
| `*` | - | Halaman 404 dengan tombol kembali ke `/` atau `/katalog` |

## Fitur per bagian

### Katalog buku dan tautan langsung

Pengunjung dapat mencari buku berdasarkan judul, nama penulis, atau kode rak, lalu menyaring daftar lewat chip kategori (`Semua`, `Kuliah`, `Novel`, `Jurnal`). Saat kartu buku diklik, elemen `<dialog>` menampilkan sinopsis, lokasi rak, penerbit, tahun terbit, jumlah halaman, ISBN (disembunyikan otomatis pada entri jurnal yang tidak memiliki ISBN), tombol tanya via WhatsApp, serta perkiraan tanggal kembali untuk buku yang sedang dipinjam.

- Modal mendukung perpindahan ke buku sebelumnya atau berikutnya sesuai hasil filter aktif, dan dapat ditutup dengan tombol `Escape` maupun klik di luar kotak dialog.
- Hook `useBookModal` menyinkronkan buku terpilih dengan hash `#buku-{id}` (contoh: `/katalog#buku-dasar-dasar-algoritma`), sehingga tautan dari bagian Klub Baca dan Pojok Belajar langsung membuka detail buku terkait.

### Pojok Belajar (React Hooks)

Bagian ini berada tepat setelah katalog buku dan memuat tiga komponen latihan pengelolaan state serta efek samping:

- Penghitung halaman (`src/components/study/ReadingCounter.jsx`) memakai `useState` untuk mencatat jumlah halaman yang dibaca hari ini terhadap target 30 halaman, dilengkapi bilah progres serta tombol `-1`, `+1 halaman`, `+5`, dan `Reset`.
- Daftar rencana baca (`src/components/study/ReadingTodoList.jsx`) memakai `useState` untuk menambah target bacaan dengan validasi input kosong, menandai item selesai, menghitung rasio tugas yang rampung, dan menghapus item.
- Rekomendasi bacaan minggu ini (`src/components/study/BookRecommendations.jsx`) mengambil 6 data bacaan dari `/data/rekomendasi-baca.json` menggunakan `useEffect` dengan dependency `[category, reloadKey]` dan pembatalan request melalui `AbortController`. Komponen ini menampilkan kerangka muat (skeleton), pesan galat beserta tombol coba lagi, tampilan kosong per kategori, serta menautkan judul yang tersedia di katalog ke `/katalog#buku-{id}`.

### Booking Ruang Diskusi dan kalkulator jatuh tempo

Formulir pemesanan menyediakan 6 slot berdurasi 2 jam (`08.00` sampai `20.00 WIB`, Senin sampai Jumat) untuk kelompok 4 sampai 8 orang hingga 30 hari ke depan.

- Pemilih slot menandai jadwal yang tersedia, sudah terisi pada `src/data/bookings.js`, dipakai sesi Klub Baca setiap Jumat pukul `16.00`, sudah lewat dari jam sekarang di zona WIB, atau tutup pada akhir pekan.
- Setelah data pemesan, kontak, jumlah anggota, dan keperluan diskusi tervalidasi, formulir menyusun ringkasan pesanan dan mengarahkannya ke `wa.me`.
- Di kolom pendamping, kalkulator jatuh tempo (`src/components/booking/DueDateCalculator.jsx`) menghitung tanggal pengembalian 14 hari, batas perpanjangan satu kali hingga 28 hari, sisa hari pinjam, atau denda keterlambatan Rp1.000 per hari per buku.

### Navigasi, bagian informasi, dan aksesibilitas

- Bilah navigasi atas menampilkan lencana status buka atau tutup berdasarkan waktu WIB saat ini (diperbarui tiap 60 detik dan saat jendela kembali fokus), penanda rute aktif dengan `NavLink`, serta menu seluler yang menutup otomatis saat berpindah rute atau menekan `Escape`.
- Jadwal Klub Baca menghitung tanggal hari Jumat terdekat berdasarkan kalender WIB melalui `src/lib/dates.js`, memberi penanda pada sesi paling dekat, dan menautkan judul buku ke katalog.
- Pertanyaan Umum menggunakan elemen `<details>` dan `<summary>` bawaan HTML dengan transisi pembukaan CSS yang mengikuti preferensi `prefers-reduced-motion`.
- Kontak & Lokasi terbagi menjadi dua kartu: kartu alamat dan jam operasional dengan tombol salin alamat ke papan klip, serta kartu layanan pengurus berisi alamat email dan tombol chat WhatsApp.
- Antarmuka menyertakan tautan lompat ke konten utama (`#konten-utama`), indikator fokus `focus-visible` untuk navigasi papan ketik, dan pengumuman perubahan konten dinamis melalui `aria-live`.

## Struktur folder

```text
Ruang-baca/
├── public/
│   ├── data/
│   │   └── rekomendasi-baca.json      # Data JSON untuk komponen useEffect
│   └── img/
│       ├── library-1.jpg
│       ├── library-2.jpg
│       └── library-3.jpg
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
│   │   │   └── Section.jsx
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
│   │   ├── bookings.js                # Jadwal slot Ruang Diskusi yang sudah terisi
│   │   ├── books.js                   # Data 12 buku koleksi perpustakaan
│   │   ├── faq.js                     # Daftar pertanyaan dan jawaban umum
│   │   └── schedule.js                # Daftar sesi dan moderator Klub Baca
│   ├── lib/
│   │   ├── availability.js            # Penentu status ketersediaan slot diskusi
│   │   └── dates.js                   # Utilitas tanggal dan jam zona waktu WIB
│   ├── App.jsx                        # Definisi Routes, RouteEffects, dan halaman 404
│   ├── index.css                      # Token tema Tailwind v4, font, dan gaya dasar
│   └── main.jsx                       # Entry point React dengan BrowserRouter
├── index.html
├── package.json
└── vite.config.js
```

## Menjalankan proyek secara lokal

Pastikan Node.js dan `npm` sudah terpasang di perangkat.

1. Pasang seluruh dependensi proyek:
   ```bash
   npm install
   ```

2. Jalankan server pengembangan Vite:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:5173/` di peramban.

3. Buat bundel produksi di folder `dist/`:
   ```bash
   npm run build
   ```

4. Tinjau hasil build produksi secara lokal:
   ```bash
   npm run preview
   ```

## Mengubah data dan konfigurasi

| Pengaturan atau data | File yang diubah |
| --- | --- |
| Nomor WhatsApp pengelola, jam operasional, batas kuota, dan daftar slot | `src/config/room.js` |
| Nama situs, alamat gedung, email, daftar menu navigasi, dan media sosial | `src/config/site.js` |
| Koleksi buku, kode rak, dan status peminjaman | `src/data/books.js` |
| Daftar slot Ruang Diskusi yang sudah dipesan | `src/data/bookings.js` |
| Buku bahasan dan nama moderator Klub Baca | `src/data/schedule.js` |
| Pertanyaan dan jawaban pada bagian FAQ | `src/data/faq.js` |
| Daftar rekomendasi bacaan mingguan (`useEffect`) | `public/data/rekomendasi-baca.json` |
| Token warna, ukuran sudut, dan konfigurasi font | `src/index.css` dan `index.html` |
