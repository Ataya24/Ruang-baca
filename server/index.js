import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { pool } from './db.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || 'ruang-baca-dev-secret-change-in-production';
const JWT_EXPIRES_IN = '8h';
const PUBLIC_IMG_DIR = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'public',
    'img'
);
const ALLOWED_IMAGE_EXT = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const VALID_CATEGORIES = new Set(['kuliah', 'novel', 'jurnal']);
const VALID_STATUSES = new Set(['tersedia', 'dipinjam']);
const VALID_SLOTS = new Set(['08:00', '10:00', '12:00', '14:00', '16:00', '18:00']);
const VALID_BOOKING_STATUSES = new Set([
    'menunggu',
    'disetujui',
    'ditolak',
    'selesai',
    'dibatalkan',
    'terjadwal',
]);
const VALID_LOAN_STATUSES = new Set(['dipinjam', 'dikembalikan']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function ensureDefaultAdmin() {
    try {
        const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM public.admin_users');
        if (rows[0].total > 0) return;

        const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'admin12345';
        const passwordHash = await bcrypt.hash(defaultPassword, 10);
        await pool.query(
            `INSERT INTO public.admin_users (username, nama_lengkap, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (username) DO NOTHING`,
            ['admin', 'Pengurus Perpustakaan', passwordHash]
        );
    } catch (err) {
        // Lewati jika tabel admin_users belum dibuat sebelum migrasi dijalankan.
        if (err.code !== '42P01') {
            console.error('Gagal menyiapkan akun admin awal:', err.message);
        }
    }
}

function requireAdmin(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
        return res.status(401).json({ message: 'Autentikasi admin diperlukan.' });
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        if (payload.role !== 'admin') {
            return res.status(403).json({ message: 'Akses ditolak.' });
        }
        req.admin = payload;
        return next();
    } catch {
        return res.status(401).json({ message: 'Sesi admin tidak valid atau kedaluwarsa.' });
    }
}

app.post('/api/auth/login', async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
        return res.status(400).json({ message: 'Username dan kata sandi wajib diisi.' });
    }

    try {
        await ensureDefaultAdmin();
        const { rows } = await pool.query(
            `SELECT id, username, nama_lengkap AS "namaLengkap", password_hash AS "passwordHash", role
       FROM public.admin_users
       WHERE username = $1`,
            [username]
        );

        const admin = rows[0];
        if (!admin) {
            return res.status(401).json({ message: 'Username atau kata sandi salah.' });
        }

        const passwordMatch = await bcrypt.compare(password, admin.passwordHash);
        if (!passwordMatch) {
            return res.status(401).json({ message: 'Username atau kata sandi salah.' });
        }

        const token = jwt.sign(
            {
                sub: admin.id,
                username: admin.username,
                namaLengkap: admin.namaLengkap,
                role: admin.role,
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        return res.json({
            token,
            admin: {
                id: admin.id,
                username: admin.username,
                namaLengkap: admin.namaLengkap,
                role: admin.role,
            },
        });
    } catch (err) {
        console.error('Gagal login admin:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
    return res.json({
        id: req.admin.sub,
        username: req.admin.username,
        namaLengkap: req.admin.namaLengkap,
        role: req.admin.role,
    });
});

app.get('/api/katalog', async (req, res) => {
    const { kategori } = req.query;

    try {
        const baseQuery = `
      SELECT
        id,
        judul,
        penulis,
        kategori,
        status,
        TO_CHAR(tanggal_kembali, 'YYYY-MM-DD') AS "tanggalKembali",
        cover,
        sinopsis,
        penerbit,
        tahun,
        halaman,
        isbn,
        rak
      FROM public.katalog_buku
    `;

        if (kategori && kategori !== 'semua') {
            if (!VALID_CATEGORIES.has(kategori)) {
                return res.status(400).json({ message: 'Kategori tidak valid.' });
            }

            const { rows } = await pool.query(
                `${baseQuery} WHERE kategori = $1 ORDER BY rak ASC, judul ASC`,
                [kategori]
            );
            return res.json(rows);
        }

        const { rows } = await pool.query(`${baseQuery} ORDER BY rak ASC, judul ASC`);
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil data katalog:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/katalog', requireAdmin, async (req, res) => {
    const {
        id,
        judul,
        penulis,
        kategori,
        status = 'tersedia',
        tanggalKembali = null,
        cover = null,
        sinopsis,
        penerbit,
        tahun,
        halaman,
        isbn = null,
        rak,
    } = req.body;

    if (
        !id ||
        !judul ||
        !penulis ||
        !VALID_CATEGORIES.has(kategori) ||
        !VALID_STATUSES.has(status) ||
        !sinopsis ||
        !penerbit ||
        !Number.isInteger(Number(tahun)) ||
        Number(halaman) <= 0 ||
        !rak
    ) {
        return res.status(400).json({ message: 'Data buku tidak lengkap atau tidak valid.' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO public.katalog_buku (
        id, judul, penulis, kategori, status, tanggal_kembali,
        cover, sinopsis, penerbit, tahun, halaman, isbn, rak
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING
        id,
        judul,
        penulis,
        kategori,
        status,
        TO_CHAR(tanggal_kembali, 'YYYY-MM-DD') AS "tanggalKembali",
        cover,
        sinopsis,
        penerbit,
        tahun,
        halaman,
        isbn,
        rak`,
            [
                id,
                judul,
                penulis,
                kategori,
                status,
                tanggalKembali || null,
                cover || null,
                sinopsis,
                penerbit,
                Number(tahun),
                Number(halaman),
                isbn || null,
                rak,
            ]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ message: 'ID buku sudah terdaftar.' });
        }
        console.error('Gagal menambah buku ke katalog:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/katalog/:id', requireAdmin, async (req, res) => {
    const id = req.params.id;
    try {
        const { rowCount } = await pool.query(
            'DELETE FROM public.katalog_buku WHERE id = $1',
            [id]
        );
        if (rowCount === 0) {
            return res.status(404).json({ message: 'Buku tidak ditemukan.' });
        }
        return res.status(204).send();
    } catch (err) {
        if (err.code === '23503') {
            return res.status(409).json({
                message: 'Buku masih memiliki riwayat peminjaman dan tidak dapat dihapus.',
            });
        }
        console.error('Gagal menghapus buku:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/peminjaman', requireAdmin, async (req, res) => {
    const { status } = req.query;

    if (status && status !== 'semua' && !VALID_LOAN_STATUSES.has(status)) {
        return res.status(400).json({ message: 'Status peminjaman tidak valid.' });
    }

    try {
        const baseQuery = `
      SELECT
        p.id,
        p.buku_id AS "bukuId",
        k.judul AS "judulBuku",
        k.rak,
        p.nama_peminjam AS "namaPeminjam",
        p.nim,
        TO_CHAR(p.tanggal_pinjam, 'YYYY-MM-DD') AS "tanggalPinjam",
        TO_CHAR(p.tanggal_jatuh_tempo, 'YYYY-MM-DD') AS "tanggalJatuhTempo",
        TO_CHAR(p.tanggal_kembali, 'YYYY-MM-DD') AS "tanggalKembali",
        p.status,
        p.catatan
      FROM public.peminjaman_buku p
      JOIN public.katalog_buku k ON k.id = p.buku_id
    `;

        if (status && status !== 'semua') {
            const { rows } = await pool.query(
                `${baseQuery} WHERE p.status = $1 ORDER BY p.tanggal_pinjam DESC, p.id DESC`,
                [status]
            );
            return res.json(rows);
        }

        const { rows } = await pool.query(
            `${baseQuery} ORDER BY (p.status = 'dipinjam') DESC, p.tanggal_pinjam DESC, p.id DESC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil riwayat peminjaman:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/peminjaman', requireAdmin, async (req, res) => {
    const {
        bukuId,
        namaPeminjam,
        nim,
        tanggalPinjam,
        tanggalJatuhTempo,
        catatan = null,
    } = req.body;

    const trimmedName = typeof namaPeminjam === 'string' ? namaPeminjam.trim() : '';
    const trimmedNim = typeof nim === 'string' ? nim.trim() : '';

    if (
        !bukuId ||
        trimmedName.length < 3 ||
        trimmedNim.length < 4 ||
        !ISO_DATE_RE.test(tanggalPinjam || '') ||
        !ISO_DATE_RE.test(tanggalJatuhTempo || '') ||
        tanggalJatuhTempo < tanggalPinjam
    ) {
        return res.status(400).json({ message: 'Data peminjaman tidak lengkap atau tidak valid.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const bookRes = await client.query(
            'SELECT id, judul, rak, status FROM public.katalog_buku WHERE id = $1 FOR UPDATE',
            [bukuId]
        );
        if (bookRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Buku tidak ditemukan.' });
        }
        if (bookRes.rows[0].status !== 'tersedia') {
            await client.query('ROLLBACK');
            return res.status(409).json({ message: 'Buku sedang dipinjam.' });
        }

        const insertRes = await client.query(
            `INSERT INTO public.peminjaman_buku (
        buku_id, nama_peminjam, nim, tanggal_pinjam, tanggal_jatuh_tempo, status, catatan
      )
      VALUES ($1, $2, $3, $4, $5, 'dipinjam', $6)
      RETURNING
        id,
        buku_id AS "bukuId",
        nama_peminjam AS "namaPeminjam",
        nim,
        TO_CHAR(tanggal_pinjam, 'YYYY-MM-DD') AS "tanggalPinjam",
        TO_CHAR(tanggal_jatuh_tempo, 'YYYY-MM-DD') AS "tanggalJatuhTempo",
        TO_CHAR(tanggal_kembali, 'YYYY-MM-DD') AS "tanggalKembali",
        status,
        catatan`,
            [bukuId, trimmedName, trimmedNim, tanggalPinjam, tanggalJatuhTempo, catatan || null]
        );

        await client.query(
            `UPDATE public.katalog_buku
       SET status = 'dipinjam', tanggal_kembali = $1
       WHERE id = $2`,
            [tanggalJatuhTempo, bukuId]
        );

        await client.query('COMMIT');

        return res.status(201).json({
            ...insertRes.rows[0],
            judulBuku: bookRes.rows[0].judul,
            rak: bookRes.rows[0].rak,
        });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Gagal mencatat peminjaman buku:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    } finally {
        client.release();
    }
});

app.patch('/api/peminjaman/:id/kembali', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID peminjaman tidak valid.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const loanRes = await client.query(
            `UPDATE public.peminjaman_buku
       SET status = 'dikembalikan', tanggal_kembali = CURRENT_DATE
       WHERE id = $1 AND status = 'dipinjam'
       RETURNING
         id,
         buku_id AS "bukuId",
         nama_peminjam AS "namaPeminjam",
         nim,
         TO_CHAR(tanggal_pinjam, 'YYYY-MM-DD') AS "tanggalPinjam",
         TO_CHAR(tanggal_jatuh_tempo, 'YYYY-MM-DD') AS "tanggalJatuhTempo",
         TO_CHAR(tanggal_kembali, 'YYYY-MM-DD') AS "tanggalKembali",
         status,
         catatan`,
            [id]
        );

        if (loanRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Peminjaman aktif tidak ditemukan.' });
        }

        await client.query(
            `UPDATE public.katalog_buku
       SET status = 'tersedia', tanggal_kembali = NULL
       WHERE id = $1`,
            [loanRes.rows[0].bukuId]
        );

        await client.query('COMMIT');
        return res.json(loanRes.rows[0]);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Gagal menyelesaikan pengembalian buku:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    } finally {
        client.release();
    }
});

app.get('/api/rekomendasi', async (req, res) => {
    const { kategori } = req.query;

    try {
        // Alias estimasi_menit ke estimasiMenit agar format respons tetap kompatibel dengan frontend.
        const baseQuery = `
      SELECT id, judul, kategori, alasan, estimasi_menit AS "estimasiMenit"
      FROM public.rekomendasi_baca
    `;

        if (kategori && kategori !== 'semua') {
            if (!VALID_CATEGORIES.has(kategori)) {
                return res.status(400).json({ message: 'Kategori tidak valid.' });
            }

            const { rows } = await pool.query(
                `${baseQuery} WHERE kategori = $1 ORDER BY id ASC`,
                [kategori]
            );
            return res.json(rows);
        }

        const { rows } = await pool.query(`${baseQuery} ORDER BY id ASC`);
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil data rekomendasi:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/rekomendasi', requireAdmin, async (req, res) => {
    const { judul, kategori, alasan, estimasiMenit } = req.body;

    if (!judul || !VALID_CATEGORIES.has(kategori) || !alasan || Number(estimasiMenit) <= 0) {
        return res.status(400).json({ message: 'Data rekomendasi tidak lengkap atau tidak valid.' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO public.rekomendasi_baca (judul, kategori, alasan, estimasi_menit)
       VALUES ($1, $2, $3, $4)
       RETURNING id, judul, kategori, alasan, estimasi_menit AS "estimasiMenit"`,
            [judul, kategori, alasan, Number(estimasiMenit)]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ message: 'Judul tersebut sudah ada dalam rekomendasi.' });
        }
        console.error('Gagal menambah rekomendasi:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/rekomendasi/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID tidak valid.' });
    }

    try {
        const { rowCount } = await pool.query(
            'DELETE FROM public.rekomendasi_baca WHERE id = $1',
            [id]
        );
        if (rowCount === 0) {
            return res.status(404).json({ message: 'Data tidak ditemukan.' });
        }
        return res.status(204).send();
    } catch (err) {
        console.error('Gagal menghapus rekomendasi:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/booking', async (req, res) => {
    const { tanggal } = req.query;

    if (tanggal && !ISO_DATE_RE.test(tanggal)) {
        return res.status(400).json({ message: 'Format tanggal harus YYYY-MM-DD.' });
    }

    try {
        const baseQuery = `
      SELECT
        id,
        nama_pemesan AS "namaPemesan",
        TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
        slot,
        jumlah_orang AS "jumlahOrang",
        status
      FROM public.booking_ruang
      WHERE status NOT IN ('dibatalkan', 'ditolak')
    `;

        if (tanggal) {
            const { rows } = await pool.query(
                `${baseQuery} AND tanggal = $1 ORDER BY slot ASC`,
                [tanggal]
            );
            return res.json(rows);
        }

        const { rows } = await pool.query(
            `${baseQuery} ORDER BY tanggal ASC, slot ASC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil data booking ruang:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/admin/booking', requireAdmin, async (req, res) => {
    const { status } = req.query;

    if (status && status !== 'semua' && !VALID_BOOKING_STATUSES.has(status)) {
        return res.status(400).json({ message: 'Status booking tidak valid.' });
    }

    try {
        const baseQuery = `
      SELECT
        id,
        nama_pemesan AS "namaPemesan",
        TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
        slot,
        jumlah_orang AS "jumlahOrang",
        status
      FROM public.booking_ruang
    `;

        if (status && status !== 'semua') {
            const { rows } = await pool.query(
                `${baseQuery} WHERE status = $1 ORDER BY tanggal DESC, slot ASC, id DESC`,
                [status]
            );
            return res.json(rows);
        }

        const { rows } = await pool.query(
            `${baseQuery} ORDER BY (status = 'menunggu') DESC, tanggal DESC, slot ASC, id DESC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil daftar booking admin:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/booking', async (req, res) => {
    const { namaPemesan, tanggal, slot, jumlahOrang } = req.body;
    const trimmedName = typeof namaPemesan === 'string' ? namaPemesan.trim() : '';
    const peopleCount = Number(jumlahOrang);

    if (
        trimmedName.length < 3 ||
        !ISO_DATE_RE.test(tanggal || '') ||
        !VALID_SLOTS.has(slot) ||
        !Number.isInteger(peopleCount) ||
        peopleCount < 4 ||
        peopleCount > 8
    ) {
        return res.status(400).json({ message: 'Data booking tidak lengkap atau tidak valid.' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO public.booking_ruang (nama_pemesan, tanggal, slot, jumlah_orang, status)
       VALUES ($1, $2, $3, $4, 'menunggu')
       RETURNING
         id,
         nama_pemesan AS "namaPemesan",
         TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
         slot,
         jumlah_orang AS "jumlahOrang",
         status`,
            [trimmedName, tanggal, slot, peopleCount]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ message: 'Slot pada tanggal tersebut sudah terisi.' });
        }
        console.error('Gagal menyimpan booking ruang:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.patch('/api/booking/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(id) || id <= 0 || !VALID_BOOKING_STATUSES.has(status)) {
        return res.status(400).json({ message: 'ID atau status booking tidak valid.' });
    }

    try {
        const { rows } = await pool.query(
            `UPDATE public.booking_ruang
       SET status = $1
       WHERE id = $2
       RETURNING
         id,
         nama_pemesan AS "namaPemesan",
         TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal,
         slot,
         jumlah_orang AS "jumlahOrang",
         status`,
            [status, id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Data booking tidak ditemukan.' });
        }
        return res.json(rows[0]);
    } catch (err) {
        console.error('Gagal memperbarui status booking:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/klub-baca', async (_req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, buku_id AS "bukuId", judul, penulis, pembahas, catatan, urutan
       FROM public.jadwal_klub_baca
       WHERE aktif = true
       ORDER BY urutan ASC, id ASC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil jadwal klub baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/klub-baca', requireAdmin, async (req, res) => {
    const { id, bukuId = null, judul, penulis, pembahas, catatan, urutan = 1 } = req.body;
    if (!id || !judul || !penulis || !pembahas || !catatan) {
        return res.status(400).json({ message: 'Data jadwal klub baca tidak lengkap.' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO public.jadwal_klub_baca (id, buku_id, judul, penulis, pembahas, catatan, urutan, aktif)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true)
       RETURNING id, buku_id AS "bukuId", judul, penulis, pembahas, catatan, urutan`,
            [id, bukuId || null, judul, penulis, pembahas, catatan, Number(urutan) || 1]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ message: 'ID jadwal klub baca sudah ada.' });
        }
        console.error('Gagal menambah jadwal klub baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/klub-baca/:id', requireAdmin, async (req, res) => {
    try {
        const { rowCount } = await pool.query(
            'DELETE FROM public.jadwal_klub_baca WHERE id = $1',
            [req.params.id]
        );
        if (rowCount === 0) {
            return res.status(404).json({ message: 'Jadwal tidak ditemukan.' });
        }
        return res.status(204).send();
    } catch (err) {
        console.error('Gagal menghapus jadwal klub baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/galeri', async (_req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, src, caption, alt, deskripsi, urutan
       FROM public.galeri_foto
       WHERE aktif = true
       ORDER BY urutan ASC, id ASC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil data galeri:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

async function saveUploadedImage(imageData, rawFileName = '') {
    const match = typeof imageData === 'string'
        ? imageData.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,(.+)$/)
        : null;

    if (!match) {
        const err = new Error('Format file gambar tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.');
        err.status = 400;
        throw err;
    }

    const mimeType = match[1].toLowerCase();
    const ext = ALLOWED_IMAGE_EXT[mimeType];
    const buffer = Buffer.from(match[2], 'base64');

    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        const err = new Error('Ukuran file gambar harus antara 1 byte hingga 5 MB.');
        err.status = 400;
        throw err;
    }

    const rawBase = path.basename(rawFileName, path.extname(rawFileName));
    const safeBase =
        rawBase
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 50) || 'galeri-foto';
    const fileName = `${safeBase}-${Date.now()}${ext}`;

    await mkdir(PUBLIC_IMG_DIR, { recursive: true });
    await writeFile(path.join(PUBLIC_IMG_DIR, fileName), buffer);
    return `/img/${fileName}`;
}

app.post('/api/galeri', requireAdmin, async (req, res) => {
    const rawSrc = typeof req.body?.src === 'string' ? req.body.src.trim() : '';
    const imageData = typeof req.body?.imageData === 'string' ? req.body.imageData : '';
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
    const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim() : '';
    const alt = typeof req.body?.alt === 'string' ? req.body.alt.trim() : '';
    const deskripsi =
        typeof req.body?.deskripsi === 'string' && req.body.deskripsi.trim()
            ? req.body.deskripsi.trim()
            : null;
    const urutan = Number(req.body?.urutan) || 1;

    if ((!imageData && !rawSrc) || !caption || !alt) {
        return res.status(400).json({ message: 'File foto, caption, dan alt text wajib diisi.' });
    }

    try {
        const src = imageData ? await saveUploadedImage(imageData, fileName) : rawSrc;
        const { rows } = await pool.query(
            `INSERT INTO public.galeri_foto (src, caption, alt, deskripsi, urutan, aktif)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id, src, caption, alt, deskripsi, urutan`,
            [src, caption, alt, deskripsi, urutan]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        if (err.status === 400) {
            return res.status(400).json({ message: err.message });
        }
        console.error('Gagal menambah foto galeri:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.patch('/api/galeri/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID foto galeri tidak valid.' });
    }

    try {
        const existingRes = await pool.query(
            'SELECT id, src, caption, alt, deskripsi, urutan FROM public.galeri_foto WHERE id = $1',
            [id]
        );
        if (existingRes.rows.length === 0) {
            return res.status(404).json({ message: 'Foto galeri tidak ditemukan.' });
        }

        const current = existingRes.rows[0];
        const imageData = typeof req.body?.imageData === 'string' ? req.body.imageData : '';
        const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
        const nextSrc = imageData
            ? await saveUploadedImage(imageData, fileName)
            : typeof req.body?.src === 'string' && req.body.src.trim()
                ? req.body.src.trim()
                : current.src;
        const nextCaption =
            typeof req.body?.caption === 'string' && req.body.caption.trim()
                ? req.body.caption.trim()
                : current.caption;
        const nextAlt =
            typeof req.body?.alt === 'string' && req.body.alt.trim()
                ? req.body.alt.trim()
                : current.alt;
        const hasDeskripsiField = Object.prototype.hasOwnProperty.call(req.body || {}, 'deskripsi');
        const nextDeskripsi = hasDeskripsiField
            ? typeof req.body.deskripsi === 'string' && req.body.deskripsi.trim()
                ? req.body.deskripsi.trim()
                : null
            : current.deskripsi;
        const nextUrutan =
            req.body?.urutan !== undefined && Number.isInteger(Number(req.body.urutan))
                ? Number(req.body.urutan)
                : current.urutan;

        const { rows } = await pool.query(
            `UPDATE public.galeri_foto
       SET src = $1, caption = $2, alt = $3, deskripsi = $4, urutan = $5
       WHERE id = $6
       RETURNING id, src, caption, alt, deskripsi, urutan`,
            [nextSrc, nextCaption, nextAlt, nextDeskripsi, nextUrutan, id]
        );
        return res.json(rows[0]);
    } catch (err) {
        console.error('Gagal memperbarui foto galeri:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/galeri/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID foto galeri tidak valid.' });
    }

    try {
        const { rowCount } = await pool.query(
            'DELETE FROM public.galeri_foto WHERE id = $1',
            [id]
        );
        if (rowCount === 0) {
            return res.status(404).json({ message: 'Foto galeri tidak ditemukan.' });
        }
        return res.status(204).send();
    } catch (err) {
        console.error('Gagal menghapus foto galeri:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.get('/api/rencana-baca', async (_req, res) => {
    try {
        const { rows } = await pool.query(
            `SELECT id, teks AS text, selesai AS done
       FROM public.rencana_baca
       ORDER BY id ASC`
        );
        return res.json(rows);
    } catch (err) {
        console.error('Gagal mengambil daftar rencana baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.post('/api/rencana-baca', async (req, res) => {
    const trimmed = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!trimmed) {
        return res.status(400).json({ message: 'Teks rencana baca wajib diisi.' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO public.rencana_baca (teks)
       VALUES ($1)
       RETURNING id, teks AS text, selesai AS done`,
            [trimmed]
        );
        return res.status(201).json(rows[0]);
    } catch (err) {
        console.error('Gagal menambah rencana baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.patch('/api/rencana-baca/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0 || typeof req.body?.done !== 'boolean') {
        return res.status(400).json({ message: 'ID atau status selesai tidak valid.' });
    }

    try {
        const { rows } = await pool.query(
            `UPDATE public.rencana_baca
       SET selesai = $1
       WHERE id = $2
       RETURNING id, teks AS text, selesai AS done`,
            [req.body.done, id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Data rencana baca tidak ditemukan.' });
        }
        return res.json(rows[0]);
    } catch (err) {
        console.error('Gagal memperbarui rencana baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/rencana-baca/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID tidak valid.' });
    }

    try {
        const { rowCount } = await pool.query(
            'DELETE FROM public.rencana_baca WHERE id = $1',
            [id]
        );
        if (rowCount === 0) {
            return res.status(404).json({ message: 'Data rencana baca tidak ditemukan.' });
        }
        return res.status(204).send();
    } catch (err) {
        console.error('Gagal menghapus rencana baca:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.use((err, _req, res, next) => {
    if (err?.type === 'entity.too.large') {
        return res.status(413).json({
            message: 'Ukuran file terlalu besar untuk dikirim. Gunakan gambar di bawah 5 MB.',
        });
    }
    return next(err);
});

ensureDefaultAdmin().finally(() => {
    app.listen(port, () => {
        console.log(`REST API berjalan di http://localhost:${port}`);
    });
});
