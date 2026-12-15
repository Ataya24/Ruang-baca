import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { pool } from './db.js';

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json());

const VALID_CATEGORIES = new Set(['kuliah', 'novel', 'jurnal']);
const VALID_STATUSES = new Set(['tersedia', 'dipinjam']);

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

app.post('/api/katalog', async (req, res) => {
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
        console.error('Gagal menambah buku ke katalog:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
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

app.post('/api/rekomendasi', async (req, res) => {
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
        console.error('Gagal menambah rekomendasi:', err);
        return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
});

app.delete('/api/rekomendasi/:id', async (req, res) => {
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

app.listen(port, () => {
    console.log(`REST API berjalan di http://localhost:${port}`);
});