import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import Section from '../components/layout/Section';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Chip from '../components/ui/Chip';
import { addDaysISO, formatTanggalPendek, getJakartaNow } from '../lib/dates';
import {
  authFetch,
  clearAdminToken,
  getAdminToken,
  setAdminToken,
} from '../lib/auth';

const TABS = [
  { id: 'peminjaman', label: 'Peminjaman Buku' },
  { id: 'katalog', label: 'Katalog Buku' },
  { id: 'booking', label: 'Booking Ruang' },
  { id: 'kurasi', label: 'Rekomendasi & Klub Baca' },
  { id: 'galeri', label: 'Galeri' },
];

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function AdminPage() {
  const todayISO = useMemo(() => getJakartaNow().dateISO, []);
  const defaultDueISO = useMemo(() => addDaysISO(todayISO, 14), [todayISO]);

  const [admin, setAdmin] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getAdminToken()));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState('peminjaman');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [books, setBooks] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loanFilter, setLoanFilter] = useState('semua');
  const [bookings, setBookings] = useState([]);
  const [bookingFilter, setBookingFilter] = useState('semua');
  const [recommendations, setRecommendations] = useState([]);
  const [clubItems, setClubItems] = useState([]);
  const [galleryItems, setGalleryItems] = useState([]);
  const [editingGalleryId, setEditingGalleryId] = useState(null);

  const [loanForm, setLoanForm] = useState({
    bukuId: '',
    namaPeminjam: '',
    nim: '',
    tanggalPinjam: todayISO,
    tanggalJatuhTempo: defaultDueISO,
    catatan: '',
  });

  const [bookForm, setBookForm] = useState({
    judul: '',
    penulis: '',
    kategori: 'kuliah',
    penerbit: '',
    tahun: '2025',
    halaman: '200',
    rak: '',
    isbn: '',
    sinopsis: '',
  });

  const [recForm, setRecForm] = useState({
    judul: '',
    kategori: 'kuliah',
    estimasiMenit: '30',
    alasan: '',
  });

  const [clubForm, setClubForm] = useState({
    judul: '',
    penulis: '',
    pembahas: '',
    catatan: '',
    urutan: '1',
  });

  const galleryFileInputRef = useRef(null);
  const [galleryForm, setGalleryForm] = useState({
    src: '',
    imageData: '',
    fileName: '',
    caption: '',
    alt: '',
    deskripsi: '',
    urutan: '1',
  });

  const handleLogout = useCallback(() => {
    clearAdminToken();
    setAdmin(null);
    setFeedback('');
    setDataError('');
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    setDataError('');

    try {
      const [booksRes, loansRes, bookingsRes, recsRes, clubRes, galleryRes] = await Promise.all([
        authFetch('/api/katalog'),
        authFetch('/api/peminjaman'),
        authFetch('/api/admin/booking'),
        authFetch('/api/rekomendasi'),
        authFetch('/api/klub-baca'),
        authFetch('/api/galeri'),
      ]);

      if ([booksRes, loansRes, bookingsRes, recsRes, clubRes, galleryRes].some((r) => r.status === 401)) {
        handleLogout();
        setLoginError('Sesi admin berakhir. Silakan login kembali.');
        return;
      }

      if (!booksRes.ok || !loansRes.ok || !bookingsRes.ok || !recsRes.ok || !clubRes.ok || !galleryRes.ok) {
        throw new Error('Gagal memuat sebagian data manajemen perpustakaan.');
      }

      const [booksData, loansData, bookingsData, recsData, clubData, galleryData] = await Promise.all([
        booksRes.json(),
        loansRes.json(),
        bookingsRes.json(),
        recsRes.json(),
        clubRes.json(),
        galleryRes.json(),
      ]);

      setBooks(booksData);
      setLoans(loansData);
      setBookings(bookingsData);
      setRecommendations(recsData);
      setClubItems(clubData);
      setGalleryItems(galleryData);
    } catch (err) {
      setDataError(err.message || 'Gagal memuat data dari server.');
    } finally {
      setLoadingData(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (!getAdminToken()) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    async function verifySession() {
      try {
        const res = await authFetch('/api/auth/me');
        if (!res.ok) {
          clearAdminToken();
          return;
        }
        const profile = await res.json();
        if (!cancelled) {
          setAdmin(profile);
        }
      } catch {
        clearAdminToken();
      } finally {
        if (!cancelled) {
          setCheckingAuth(false);
        }
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (admin) {
      loadAllAdminData();
    }
  }, [admin, loadAllAdminData]);

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError('');
    setLoggingIn(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setLoginError(payload.message || 'Login gagal.');
        return;
      }

      setAdminToken(payload.token);
      setAdmin(payload.admin);
      setPassword('');
    } catch {
      setLoginError('Tidak dapat terhubung ke server autentikasi.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleCreateLoan(event) {
    event.preventDefault();
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch('/api/peminjaman', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loanForm),
      });

      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal mencatat peminjaman.');
        return;
      }

      setLoanForm({
        bukuId: '',
        namaPeminjam: '',
        nim: '',
        tanggalPinjam: todayISO,
        tanggalJatuhTempo: defaultDueISO,
        catatan: '',
      });
      setFeedback(`Peminjaman "${payload.judulBuku}" dicatat.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat mencatat peminjaman.');
    }
  }

  async function handleReturnLoan(loanId) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/peminjaman/${loanId}/kembali`, {
        method: 'PATCH',
      });
      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal memproses pengembalian.');
        return;
      }
      setFeedback('Buku ditandai sudah dikembalikan.');
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat memproses pengembalian.');
    }
  }

  async function handleCreateBook(event) {
    event.preventDefault();
    setFeedback('');
    setDataError('');

    const id = slugify(bookForm.judul);
    try {
      const response = await authFetch('/api/katalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          ...bookForm,
          tahun: Number(bookForm.tahun),
          halaman: Number(bookForm.halaman),
          isbn: bookForm.isbn.trim() || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal menambah buku.');
        return;
      }
      setBookForm({
        judul: '',
        penulis: '',
        kategori: 'kuliah',
        penerbit: '',
        tahun: '2025',
        halaman: '200',
        rak: '',
        isbn: '',
        sinopsis: '',
      });
      setFeedback(`Buku "${payload.judul}" ditambahkan ke katalog.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menambah buku.');
    }
  }

  async function handleDeleteBook(bookId) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/katalog/${encodeURIComponent(bookId)}`, {
        method: 'DELETE',
      });
      if (!response.ok && response.status !== 204) {
        const payload = await response.json();
        setDataError(payload.message || 'Gagal menghapus buku.');
        return;
      }
      setFeedback('Buku dihapus dari katalog.');
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menghapus buku.');
    }
  }

  async function handleBookingStatus(bookingId, status) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/booking/${bookingId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal memperbarui status booking.');
        return;
      }
      setFeedback(`Status booking #${bookingId} diubah menjadi ${status}.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat memperbarui booking.');
    }
  }

  async function handleCreateRecommendation(event) {
    event.preventDefault();
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch('/api/rekomendasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...recForm,
          estimasiMenit: Number(recForm.estimasiMenit),
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal menambah rekomendasi.');
        return;
      }
      setRecForm({ judul: '', kategori: 'kuliah', estimasiMenit: '30', alasan: '' });
      setFeedback(`Rekomendasi "${payload.judul}" ditambahkan.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menambah rekomendasi.');
    }
  }

  async function handleDeleteRecommendation(id) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/rekomendasi/${id}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 204) {
        const payload = await response.json();
        setDataError(payload.message || 'Gagal menghapus rekomendasi.');
        return;
      }
      setFeedback('Rekomendasi dihapus.');
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menghapus rekomendasi.');
    }
  }

  async function handleCreateClub(event) {
    event.preventDefault();
    setFeedback('');
    setDataError('');

    const id = slugify(clubForm.judul);
    const matchedBook = books.find(
      (b) => b.judul.toLowerCase() === clubForm.judul.trim().toLowerCase()
    );

    try {
      const response = await authFetch('/api/klub-baca', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          bukuId: matchedBook?.id || null,
          ...clubForm,
          urutan: Number(clubForm.urutan) || 1,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setDataError(payload.message || 'Gagal menambah jadwal klub baca.');
        return;
      }
      setClubForm({ judul: '', penulis: '', pembahas: '', catatan: '', urutan: '1' });
      setFeedback(`Jadwal "${payload.judul}" ditambahkan.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menambah jadwal klub baca.');
    }
  }

  async function handleDeleteClub(id) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/klub-baca/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!response.ok && response.status !== 204) {
        const payload = await response.json();
        setDataError(payload.message || 'Gagal menghapus jadwal klub baca.');
        return;
      }
      setFeedback('Jadwal klub baca dihapus.');
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menghapus jadwal klub baca.');
    }
  }

  function handleGalleryFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      setGalleryForm((prev) => ({ ...prev, imageData: '', fileName: '' }));
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setDataError('Format file tidak didukung. Pilih gambar JPG, PNG, WebP, atau GIF.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setDataError('Ukuran file maksimal 5 MB.');
      event.target.value = '';
      return;
    }

    setDataError('');
    const reader = new FileReader();
    reader.onload = () => {
      setGalleryForm((prev) => ({
        ...prev,
        imageData: typeof reader.result === 'string' ? reader.result : '',
        fileName: file.name,
      }));
    };
    reader.onerror = () => {
      setDataError('Gagal membaca file gambar yang dipilih.');
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveGallery(event) {
    event.preventDefault();
    setFeedback('');
    setDataError('');

    const isEditing = editingGalleryId !== null;
    if (!isEditing && !galleryForm.imageData) {
      setDataError('Silakan pilih file foto terlebih dahulu.');
      return;
    }

    const url = isEditing ? `/api/galeri/${editingGalleryId}` : '/api/galeri';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      const response = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          src: galleryForm.src,
          imageData: galleryForm.imageData || undefined,
          fileName: galleryForm.fileName || undefined,
          caption: galleryForm.caption,
          alt: galleryForm.alt,
          deskripsi: galleryForm.deskripsi.trim() || null,
          urutan: Number(galleryForm.urutan) || 1,
        }),
      });
      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : null;

      if (!response.ok) {
        if (response.status === 413) {
          setDataError(
            payload?.message ||
              'Ukuran file ditolak server (413). Restart server API (npm run api) atau gunakan file lebih kecil.'
          );
          return;
        }
        setDataError(
          payload?.message ||
            `Gagal menyimpan foto galeri (HTTP ${response.status}). Pastikan server API sudah di-restart.`
        );
        return;
      }

      if (!payload) {
        setDataError('Respons server tidak valid saat menyimpan foto galeri.');
        return;
      }

      setEditingGalleryId(null);
      if (galleryFileInputRef.current) {
        galleryFileInputRef.current.value = '';
      }
      setGalleryForm({
        src: '',
        imageData: '',
        fileName: '',
        caption: '',
        alt: '',
        deskripsi: '',
        urutan: String(galleryItems.length + 1),
      });
      setFeedback(
        isEditing
          ? `Foto "${payload.caption}" diperbarui.`
          : `Foto "${payload.caption}" diunggah ke ${payload.src} dan ditambahkan ke galeri.`
      );
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menyimpan foto galeri.');
    }
  }

  function handleStartEditGallery(item) {
    setEditingGalleryId(item.id);
    if (galleryFileInputRef.current) {
      galleryFileInputRef.current.value = '';
    }
    setGalleryForm({
      src: item.src,
      imageData: '',
      fileName: '',
      caption: item.caption,
      alt: item.alt,
      deskripsi: item.deskripsi || '',
      urutan: String(item.urutan ?? 1),
    });
  }

  function handleCancelEditGallery() {
    setEditingGalleryId(null);
    if (galleryFileInputRef.current) {
      galleryFileInputRef.current.value = '';
    }
    setGalleryForm({
      src: '',
      imageData: '',
      fileName: '',
      caption: '',
      alt: '',
      deskripsi: '',
      urutan: String(galleryItems.length + 1),
    });
  }

  async function handleClearGalleryDescription(item) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/galeri/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deskripsi: null }),
      });
      if (!response.ok) {
        const payload = await response.json();
        setDataError(payload.message || 'Gagal menghapus deskripsi foto.');
        return;
      }
      if (editingGalleryId === item.id) {
        setGalleryForm((prev) => ({ ...prev, deskripsi: '' }));
      }
      setFeedback(`Deskripsi foto "${item.caption}" dihapus.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menghapus deskripsi.');
    }
  }

  async function handleDeleteGallery(item) {
    setFeedback('');
    setDataError('');

    try {
      const response = await authFetch(`/api/galeri/${item.id}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 204) {
        const payload = await response.json();
        setDataError(payload.message || 'Gagal menghapus foto galeri.');
        return;
      }
      if (editingGalleryId === item.id) {
        handleCancelEditGallery();
      }
      setFeedback(`Foto "${item.caption}" dihapus dari galeri.`);
      await loadAllAdminData();
    } catch {
      setDataError('Gagal menghubungi server saat menghapus foto galeri.');
    }
  }

  const availableBooks = useMemo(
    () => books.filter((book) => book.status === 'tersedia'),
    [books]
  );

  const filteredLoans = useMemo(() => {
    if (loanFilter === 'semua') return loans;
    return loans.filter((loan) => loan.status === loanFilter);
  }, [loans, loanFilter]);

  if (checkingAuth) {
    return (
      <Section tone="paper" ariaLabelledby="admin-loading-heading">
        <h1 id="admin-loading-heading" className="font-heading text-2xl font-normal text-ink">
          Memeriksa sesi admin...
        </h1>
      </Section>
    );
  }

  if (!admin) {
    return (
      <Section tone="paper" ariaLabelledby="admin-login-heading">
        <div className="mx-auto max-w-md border border-line border-t-4 border-t-brand bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 font-mono text-xs text-brand">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Akses Pengurus Perpustakaan</span>
          </div>
          <h1
            id="admin-login-heading"
            className="mt-2 font-heading text-2xl font-normal tracking-tight text-ink"
          >
            Login Admin Ruang Baca
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Masuk untuk mencatat riwayat peminjaman buku, mengelola katalog, dan memverifikasi booking ruang diskusi.
          </p>

          <form onSubmit={handleLogin} className="mt-6 grid gap-5">
            <div>
              <label htmlFor="admin-username" className="mb-1.5 block text-sm font-medium text-ink">
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Username admin"
                className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-ink">
                Kata sandi
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand"
              />
            </div>

            {loginError && (
              <p
                role="alert"
                className="border border-danger/25 border-l-4 border-l-danger bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {loginError}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              align="center"
              disabled={loggingIn}
              className="w-full"
            >
              <span>{loggingIn ? 'Memverifikasi...' : 'Masuk'}</span>
            </Button>
          </form>
        </div>
      </Section>
    );
  }

  return (
    <Section tone="paper" compact ariaLabelledby="admin-dashboard-heading">
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="sand">{admin.role}</Badge>
            <span className="font-mono text-xs text-muted">@{admin.username}</span>
          </div>
          <h1
            id="admin-dashboard-heading"
            className="mt-2 font-heading text-3xl font-normal tracking-tight text-ink"
          >
            Panel Pengurus Perpustakaan
          </h1>
          <p className="mt-1 text-sm text-muted">
            Masuk sebagai {admin.namaLengkap}. Kelola peminjaman buku, katalog, booking ruang, dan kurasi bacaan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="tertiary" size="sm" onClick={loadAllAdminData} disabled={loadingData}>
            <RefreshCw size={15} aria-hidden="true" className={loadingData ? 'animate-spin' : ''} />
            <span>Muat ulang</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleLogout}>
            <LogOut size={15} aria-hidden="true" />
            <span>Keluar</span>
          </Button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Bagian manajemen perpustakaan"
        className="mt-6 flex flex-wrap border-b border-line"
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-11 border-b-2 px-4 text-sm transition-colors ${
                isSelected
                  ? 'border-brand bg-white font-medium text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {dataError && (
        <div
          role="alert"
          className="mt-5 border border-danger/25 border-l-4 border-l-danger bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {dataError}
        </div>
      )}

      {feedback && (
        <p
          role="status"
          className="mt-5 border border-success/25 border-l-4 border-l-success bg-success-soft px-4 py-3 text-sm text-success"
        >
          {feedback}
        </p>
      )}

      {loadingData && books.length === 0 ? (
        <p className="mt-8 text-sm text-muted" role="status">
          Memuat data perpustakaan...
        </p>
      ) : (
        <div className="mt-6">
          {activeTab === 'peminjaman' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateLoan}
                className="border border-line border-t-4 border-t-brand bg-white p-6 lg:col-span-4"
              >
                <h2 className="font-heading text-xl font-medium text-ink">
                  Catat Peminjaman Baru
                </h2>
                <div className="mt-5 grid gap-4">
                  <div>
                    <label htmlFor="loan-book" className="mb-1.5 block text-sm font-medium text-ink">
                      Pilih buku tersedia
                    </label>
                    <select
                      id="loan-book"
                      required
                      value={loanForm.bukuId}
                      onChange={(e) => setLoanForm((prev) => ({ ...prev, bukuId: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    >
                      <option value="">-- Pilih buku --</option>
                      {availableBooks.map((book) => (
                        <option key={book.id} value={book.id}>
                          {book.judul} (Rak {book.rak})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="loan-name" className="mb-1.5 block text-sm font-medium text-ink">
                      Nama peminjam
                    </label>
                    <input
                      id="loan-name"
                      type="text"
                      required
                      value={loanForm.namaPeminjam}
                      onChange={(e) =>
                        setLoanForm((prev) => ({ ...prev, namaPeminjam: e.target.value }))
                      }
                      placeholder="Nama lengkap mahasiswa"
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3.5 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div>
                    <label htmlFor="loan-nim" className="mb-1.5 block text-sm font-medium text-ink">
                      NIM
                    </label>
                    <input
                      id="loan-nim"
                      type="text"
                      required
                      value={loanForm.nim}
                      onChange={(e) => setLoanForm((prev) => ({ ...prev, nim: e.target.value }))}
                      placeholder="Nomor Induk Mahasiswa"
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3.5 font-mono text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="loan-start" className="mb-1.5 block text-sm font-medium text-ink">
                        Tanggal pinjam
                      </label>
                      <input
                        id="loan-start"
                        type="date"
                        required
                        value={loanForm.tanggalPinjam}
                        onChange={(e) =>
                          setLoanForm((prev) => ({ ...prev, tanggalPinjam: e.target.value }))
                        }
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-2.5 text-sm text-ink focus:border-brand"
                      />
                    </div>
                    <div>
                      <label htmlFor="loan-due" className="mb-1.5 block text-sm font-medium text-ink">
                        Jatuh tempo
                      </label>
                      <input
                        id="loan-due"
                        type="date"
                        required
                        value={loanForm.tanggalJatuhTempo}
                        onChange={(e) =>
                          setLoanForm((prev) => ({ ...prev, tanggalJatuhTempo: e.target.value }))
                        }
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-2.5 text-sm text-ink focus:border-brand"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="loan-note" className="mb-1.5 block text-sm font-medium text-ink">
                      Catatan (opsional)
                    </label>
                    <input
                      id="loan-note"
                      type="text"
                      value={loanForm.catatan}
                      onChange={(e) => setLoanForm((prev) => ({ ...prev, catatan: e.target.value }))}
                      placeholder="Keterangan singkat"
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3.5 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <Button type="submit" variant="primary" size="md" className="mt-2 w-full">
                    <Plus size={16} aria-hidden="true" />
                    <span>Simpan Peminjaman</span>
                  </Button>
                </div>
              </form>

              <div className="border border-line bg-white p-6 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-heading text-xl font-medium text-ink">
                    Riwayat Peminjaman Buku
                  </h2>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status peminjaman">
                    {[
                      { id: 'semua', label: 'Semua' },
                      { id: 'dipinjam', label: 'Dipinjam' },
                      { id: 'dikembalikan', label: 'Dikembalikan' },
                    ].map((opt) => (
                      <Chip
                        key={opt.id}
                        active={loanFilter === opt.id}
                        onClick={() => setLoanFilter(opt.id)}
                      >
                        {opt.label}
                      </Chip>
                    ))}
                  </div>
                </div>

                {filteredLoans.length === 0 ? (
                  <p className="mt-6 border border-dashed border-field-border bg-paper p-6 text-center text-sm text-muted">
                    Belum ada data peminjaman untuk filter ini.
                  </p>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-line bg-surface font-mono text-xs text-muted">
                          <th className="p-3 font-medium">Buku</th>
                          <th className="p-3 font-medium">Peminjam</th>
                          <th className="p-3 font-medium">Pinjam / Tempo</th>
                          <th className="p-3 font-medium">Status</th>
                          <th className="p-3 font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {filteredLoans.map((loan) => (
                          <tr key={loan.id} className="hover:bg-paper">
                            <td className="p-3">
                              <p className="font-medium text-ink">{loan.judulBuku}</p>
                              <p className="font-mono text-xs text-muted">Rak {loan.rak}</p>
                            </td>
                            <td className="p-3">
                              <p className="text-ink">{loan.namaPeminjam}</p>
                              <p className="font-mono text-xs text-muted">{loan.nim}</p>
                            </td>
                            <td className="p-3 font-mono text-xs text-muted">
                              <p>Pinjam: {formatTanggalPendek(loan.tanggalPinjam)}</p>
                              <p>Tempo: {formatTanggalPendek(loan.tanggalJatuhTempo)}</p>
                              {loan.tanggalKembali && (
                                <p className="text-success">
                                  Kembali: {formatTanggalPendek(loan.tanggalKembali)}
                                </p>
                              )}
                            </td>
                            <td className="p-3">
                              <Badge tone={loan.status === 'dipinjam' ? 'danger' : 'success'} dot>
                                {loan.status === 'dipinjam' ? 'Dipinjam' : 'Dikembalikan'}
                              </Badge>
                            </td>
                            <td className="p-3">
                              {loan.status === 'dipinjam' ? (
                                <Button
                                  variant="tertiary"
                                  size="sm"
                                  onClick={() => handleReturnLoan(loan.id)}
                                >
                                  Kembalikan
                                </Button>
                              ) : (
                                <span className="font-mono text-xs text-muted">Selesai</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'katalog' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateBook}
                className="border border-line border-t-4 border-t-brand bg-white p-6 lg:col-span-4"
              >
                <h2 className="font-heading text-xl font-medium text-ink">
                  Tambah Koleksi Buku
                </h2>
                <div className="mt-5 grid gap-4">
                  <div>
                    <label htmlFor="book-title" className="mb-1 block text-sm font-medium text-ink">
                      Judul buku
                    </label>
                    <input
                      id="book-title"
                      type="text"
                      required
                      value={bookForm.judul}
                      onChange={(e) => setBookForm((p) => ({ ...p, judul: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-author" className="mb-1 block text-sm font-medium text-ink">
                      Penulis
                    </label>
                    <input
                      id="book-author"
                      type="text"
                      required
                      value={bookForm.penulis}
                      onChange={(e) => setBookForm((p) => ({ ...p, penulis: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="book-cat" className="mb-1 block text-sm font-medium text-ink">
                        Kategori
                      </label>
                      <select
                        id="book-cat"
                        value={bookForm.kategori}
                        onChange={(e) => setBookForm((p) => ({ ...p, kategori: e.target.value }))}
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                      >
                        <option value="kuliah">Kuliah</option>
                        <option value="novel">Novel</option>
                        <option value="jurnal">Jurnal</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="book-rak" className="mb-1 block text-sm font-medium text-ink">
                        Kode rak
                      </label>
                      <input
                        id="book-rak"
                        type="text"
                        required
                        value={bookForm.rak}
                        onChange={(e) => setBookForm((p) => ({ ...p, rak: e.target.value }))}
                        placeholder="A-1"
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="book-pub" className="mb-1 block text-sm font-medium text-ink">
                      Penerbit
                    </label>
                    <input
                      id="book-pub"
                      type="text"
                      required
                      value={bookForm.penerbit}
                      onChange={(e) => setBookForm((p) => ({ ...p, penerbit: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="book-year" className="mb-1 block text-sm font-medium text-ink">
                        Tahun
                      </label>
                      <input
                        id="book-year"
                        type="number"
                        required
                        value={bookForm.tahun}
                        onChange={(e) => setBookForm((p) => ({ ...p, tahun: e.target.value }))}
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                      />
                    </div>
                    <div>
                      <label htmlFor="book-pages" className="mb-1 block text-sm font-medium text-ink">
                        Halaman
                      </label>
                      <input
                        id="book-pages"
                        type="number"
                        min={1}
                        required
                        value={bookForm.halaman}
                        onChange={(e) => setBookForm((p) => ({ ...p, halaman: e.target.value }))}
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="book-synopsis" className="mb-1 block text-sm font-medium text-ink">
                      Sinopsis
                    </label>
                    <textarea
                      id="book-synopsis"
                      rows={3}
                      required
                      value={bookForm.sinopsis}
                      onChange={(e) => setBookForm((p) => ({ ...p, sinopsis: e.target.value }))}
                      className="w-full rounded-none border-0 border-b border-field-border bg-paper p-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <Button type="submit" variant="primary" size="md" className="w-full">
                    <Plus size={16} aria-hidden="true" />
                    <span>Simpan Buku</span>
                  </Button>
                </div>
              </form>

              <div className="border border-line bg-white p-6 lg:col-span-8">
                <h2 className="font-heading text-xl font-medium text-ink">
                  Daftar Koleksi ({books.length} buku)
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface font-mono text-xs text-muted">
                        <th className="p-3 font-medium">Judul &amp; Penulis</th>
                        <th className="p-3 font-medium">Rak</th>
                        <th className="p-3 font-medium">Status</th>
                        <th className="p-3 font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {books.map((book) => (
                        <tr key={book.id} className="hover:bg-paper">
                          <td className="p-3">
                            <p className="font-medium text-ink">{book.judul}</p>
                            <p className="text-xs text-muted">{book.penulis}</p>
                          </td>
                          <td className="p-3 font-mono text-xs text-ink">{book.rak}</td>
                          <td className="p-3">
                            <Badge tone={book.status === 'tersedia' ? 'success' : 'danger'} dot>
                              {book.status === 'tersedia' ? 'Tersedia' : 'Dipinjam'}
                            </Badge>
                          </td>
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() => handleDeleteBook(book.id)}
                              aria-label={`Hapus ${book.judul}`}
                              className="inline-flex size-10 items-center justify-center text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'booking' && (() => {
            const BOOKING_STATUS_META = {
              menunggu: { label: 'Menunggu', tone: 'sand' },
              disetujui: { label: 'Disetujui', tone: 'success' },
              ditolak: { label: 'Ditolak', tone: 'danger' },
              selesai: { label: 'Selesai', tone: 'brand' },
              dibatalkan: { label: 'Dibatalkan', tone: 'neutral' },
              terjadwal: { label: 'Menunggu', tone: 'sand' },
            };

            const filteredBookings =
              bookingFilter === 'semua'
                ? bookings
                : bookings.filter((item) => item.status === bookingFilter);

            return (
              <div className="border border-line bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-heading text-xl font-medium text-ink">
                    Daftar Booking Ruang Diskusi ({filteredBookings.length})
                  </h2>
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Filter status booking"
                  >
                    {[
                      { id: 'semua', label: 'Semua' },
                      { id: 'menunggu', label: 'Menunggu' },
                      { id: 'disetujui', label: 'Disetujui' },
                      { id: 'ditolak', label: 'Ditolak' },
                      { id: 'selesai', label: 'Selesai' },
                    ].map((opt) => (
                      <Chip
                        key={opt.id}
                        active={bookingFilter === opt.id}
                        onClick={() => setBookingFilter(opt.id)}
                      >
                        {opt.label}
                      </Chip>
                    ))}
                  </div>
                </div>

                {filteredBookings.length === 0 ? (
                  <p className="mt-5 border border-dashed border-field-border bg-paper p-6 text-center text-sm text-muted">
                    Belum ada data booking ruang diskusi untuk filter ini.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-line bg-surface font-mono text-xs text-muted">
                          <th className="p-3 font-medium">Pemesan</th>
                          <th className="p-3 font-medium">Tanggal &amp; Slot</th>
                          <th className="p-3 font-medium">Peserta</th>
                          <th className="p-3 font-medium">Status</th>
                          <th className="p-3 font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {filteredBookings.map((item) => {
                          const meta = BOOKING_STATUS_META[item.status] || {
                            label: item.status,
                            tone: 'neutral',
                          };
                          const isPending =
                            item.status === 'menunggu' || item.status === 'terjadwal';

                          return (
                            <tr key={item.id} className="hover:bg-paper">
                              <td className="p-3 font-medium text-ink">{item.namaPemesan}</td>
                              <td className="p-3 font-mono text-xs text-muted">
                                {formatTanggalPendek(item.tanggal)} · {item.slot} WIB
                              </td>
                              <td className="p-3 font-mono text-xs text-ink">
                                {item.jumlahOrang} orang
                              </td>
                              <td className="p-3">
                                <Badge tone={meta.tone} dot>
                                  {meta.label}
                                </Badge>
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap gap-2">
                                  {isPending && (
                                    <>
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleBookingStatus(item.id, 'disetujui')}
                                      >
                                        Setujui
                                      </Button>
                                      <Button
                                        variant="tertiary"
                                        size="sm"
                                        onClick={() => handleBookingStatus(item.id, 'ditolak')}
                                      >
                                        Tolak
                                      </Button>
                                    </>
                                  )}
                                  {item.status === 'disetujui' && (
                                    <>
                                      <Button
                                        variant="tertiary"
                                        size="sm"
                                        onClick={() => handleBookingStatus(item.id, 'selesai')}
                                      >
                                        Selesai
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleBookingStatus(item.id, 'ditolak')}
                                      >
                                        Tolak
                                      </Button>
                                    </>
                                  )}
                                  {!isPending && item.status !== 'disetujui' && (
                                    <span className="font-mono text-xs text-muted">
                                      {meta.label}
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'kurasi' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-line bg-white p-6">
                <h2 className="font-heading text-xl font-medium text-ink">
                  Rekomendasi Bacaan ({recommendations.length})
                </h2>
                <form onSubmit={handleCreateRecommendation} className="mt-4 grid gap-3 border-b border-line pb-5">
                  <input
                    type="text"
                    required
                    placeholder="Judul buku rekomendasi"
                    value={recForm.judul}
                    onChange={(e) => setRecForm((p) => ({ ...p, judul: e.target.value }))}
                    className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={recForm.kategori}
                      onChange={(e) => setRecForm((p) => ({ ...p, kategori: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    >
                      <option value="kuliah">Kuliah</option>
                      <option value="novel">Novel</option>
                      <option value="jurnal">Jurnal</option>
                    </select>
                    <input
                      type="number"
                      min={5}
                      required
                      placeholder="Estimasi menit"
                      value={recForm.estimasiMenit}
                      onChange={(e) =>
                        setRecForm((p) => ({ ...p, estimasiMenit: e.target.value }))
                      }
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Alasan kurasi"
                    value={recForm.alasan}
                    onChange={(e) => setRecForm((p) => ({ ...p, alasan: e.target.value }))}
                    className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                  />
                  <Button type="submit" variant="primary" size="sm">
                    <Plus size={15} aria-hidden="true" />
                    <span>Tambah Rekomendasi</span>
                  </Button>
                </form>

                <ul className="mt-4 divide-y divide-line">
                  {recommendations.map((rec) => (
                    <li key={rec.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-ink">{rec.judul}</p>
                        <p className="font-mono text-xs text-muted">
                          {rec.kategori} · {rec.estimasiMenit} menit
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecommendation(rec.id)}
                        aria-label={`Hapus rekomendasi ${rec.judul}`}
                        className="inline-flex size-10 items-center justify-center text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-line bg-white p-6">
                <h2 className="font-heading text-xl font-medium text-ink">
                  Jadwal Klub Baca ({clubItems.length})
                </h2>
                <form onSubmit={handleCreateClub} className="mt-4 grid gap-3 border-b border-line pb-5">
                  <input
                    type="text"
                    required
                    placeholder="Judul buku bahasan"
                    value={clubForm.judul}
                    onChange={(e) => setClubForm((p) => ({ ...p, judul: e.target.value }))}
                    className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Penulis"
                      value={clubForm.penulis}
                      onChange={(e) => setClubForm((p) => ({ ...p, penulis: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Moderator"
                      value={clubForm.pembahas}
                      onChange={(e) => setClubForm((p) => ({ ...p, pembahas: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Catatan sesi"
                      value={clubForm.catatan}
                      onChange={(e) => setClubForm((p) => ({ ...p, catatan: e.target.value }))}
                      className="col-span-2 h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      placeholder="Urutan"
                      value={clubForm.urutan}
                      onChange={(e) => setClubForm((p) => ({ ...p, urutan: e.target.value }))}
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    <Plus size={15} aria-hidden="true" />
                    <span>Tambah Jadwal</span>
                  </Button>
                </form>

                <ul className="mt-4 divide-y divide-line">
                  {clubItems.map((club) => (
                    <li key={club.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-ink">{club.judul}</p>
                        <p className="text-xs text-muted">
                          {club.penulis} · Moderator: {club.pembahas}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteClub(club.id)}
                        aria-label={`Hapus jadwal ${club.judul}`}
                        className="inline-flex size-10 items-center justify-center text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'galeri' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveGallery}
                className="border border-line border-t-4 border-t-brand bg-white p-6 lg:col-span-4"
              >
                <h2 className="font-heading text-xl font-medium text-ink">
                  {editingGalleryId ? 'Edit Foto Galeri' : 'Tambah Foto Galeri'}
                </h2>
                <div className="mt-5 grid gap-4">
                  <div>
                    <label htmlFor="gal-file" className="mb-1 block text-sm font-medium text-ink">
                      {editingGalleryId ? 'Ganti file foto (opsional)' : 'Pilih file foto'}
                    </label>
                    <input
                      ref={galleryFileInputRef}
                      id="gal-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      required={!editingGalleryId}
                      onChange={handleGalleryFileChange}
                      className="block w-full rounded-none border-0 border-b border-field-border bg-paper px-3 py-2.5 text-sm text-ink file:mr-3 file:cursor-pointer file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-brand"
                    />
                    <p className="mt-1.5 text-xs text-muted">
                      Format JPG, PNG, WebP, atau GIF (maks. 5 MB). File otomatis disimpan ke{' '}
                      <code className="font-mono text-ink">/img</code>.
                    </p>
                    {(galleryForm.imageData || galleryForm.src) && (
                      <div className="mt-3 flex items-center gap-3 border border-line bg-paper p-2">
                        <img
                          src={galleryForm.imageData || galleryForm.src}
                          alt="Pratinjau foto galeri"
                          width="64"
                          height="48"
                          className="h-12 w-16 shrink-0 border border-line object-cover"
                        />
                        <p className="truncate font-mono text-xs text-muted">
                          {galleryForm.fileName || galleryForm.src}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label htmlFor="gal-caption" className="mb-1 block text-sm font-medium text-ink">
                        Judul / Caption
                      </label>
                      <input
                        id="gal-caption"
                        type="text"
                        required
                        value={galleryForm.caption}
                        onChange={(e) =>
                          setGalleryForm((p) => ({ ...p, caption: e.target.value }))
                        }
                        placeholder="Pojok Baca Tenang"
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                      />
                    </div>
                    <div>
                      <label htmlFor="gal-order" className="mb-1 block text-sm font-medium text-ink">
                        Urutan
                      </label>
                      <input
                        id="gal-order"
                        type="number"
                        min={1}
                        required
                        value={galleryForm.urutan}
                        onChange={(e) =>
                          setGalleryForm((p) => ({ ...p, urutan: e.target.value }))
                        }
                        className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 font-mono text-sm text-ink focus:border-brand"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="gal-alt" className="mb-1 block text-sm font-medium text-ink">
                      Teks alternatif (Alt)
                    </label>
                    <input
                      id="gal-alt"
                      type="text"
                      required
                      value={galleryForm.alt}
                      onChange={(e) => setGalleryForm((p) => ({ ...p, alt: e.target.value }))}
                      placeholder="Deskripsi gambar untuk aksesibilitas"
                      className="h-11 w-full rounded-none border-0 border-b border-field-border bg-paper px-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div>
                    <label htmlFor="gal-desc" className="mb-1 block text-sm font-medium text-ink">
                      Deskripsi (opsional)
                    </label>
                    <textarea
                      id="gal-desc"
                      rows={3}
                      value={galleryForm.deskripsi}
                      onChange={(e) =>
                        setGalleryForm((p) => ({ ...p, deskripsi: e.target.value }))
                      }
                      placeholder="Kosongkan jika tidak ingin menampilkan deskripsi"
                      className="w-full rounded-none border-0 border-b border-field-border bg-paper p-3 text-sm text-ink focus:border-brand"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="primary" size="md" className="flex-1">
                      <Plus size={16} aria-hidden="true" />
                      <span>{editingGalleryId ? 'Simpan Perubahan' : 'Tambah Foto'}</span>
                    </Button>
                    {editingGalleryId && (
                      <Button
                        type="button"
                        variant="tertiary"
                        size="md"
                        onClick={handleCancelEditGallery}
                      >
                        Batal
                      </Button>
                    )}
                  </div>
                </div>
              </form>

              <div className="border border-line bg-white p-6 lg:col-span-8">
                <h2 className="font-heading text-xl font-medium text-ink">
                  Daftar Foto Galeri ({galleryItems.length})
                </h2>

                {galleryItems.length === 0 ? (
                  <p className="mt-5 border border-dashed border-field-border bg-paper p-6 text-center text-sm text-muted">
                    Belum ada foto di galeri.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-line bg-surface font-mono text-xs text-muted">
                          <th className="p-3 font-medium">Foto</th>
                          <th className="p-3 font-medium">Caption &amp; Deskripsi</th>
                          <th className="p-3 font-medium">Urutan</th>
                          <th className="p-3 font-medium">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {galleryItems.map((item) => (
                          <tr key={item.id} className="hover:bg-paper">
                            <td className="p-3">
                              <img
                                src={item.src}
                                alt={item.alt}
                                width="80"
                                height="60"
                                className="h-14 w-20 border border-line object-cover"
                              />
                            </td>
                            <td className="p-3">
                              <p className="font-medium text-ink">{item.caption}</p>
                              <p className="mt-0.5 font-mono text-xs text-muted">{item.src}</p>
                              <p className="mt-1 text-xs text-muted">
                                {item.deskripsi ? item.deskripsi : 'Tanpa deskripsi'}
                              </p>
                            </td>
                            <td className="p-3 font-mono text-xs text-ink">{item.urutan}</td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="tertiary"
                                  size="sm"
                                  onClick={() => handleStartEditGallery(item)}
                                >
                                  Edit
                                </Button>
                                {item.deskripsi && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleClearGalleryDescription(item)}
                                  >
                                    Hapus deskripsi
                                  </Button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGallery(item)}
                                  aria-label={`Hapus foto ${item.caption}`}
                                  className="inline-flex size-10 items-center justify-center text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
