import { useEffect, useState } from 'react';
import { books as initialBooks } from '../../data/books';
import { ROOM_CONFIG } from '../../config/room';
import Section from '../layout/Section';
import Button from '../ui/Button';

export default function Hero() {
  const [totalBooks, setTotalBooks] = useState(initialBooks.length);
  const [isLoadingBooks, setIsLoadingBooks] = useState(true);
  const [catalogFallback, setCatalogFallback] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchTotalBooks() {
      setIsLoadingBooks(true);
      setCatalogFallback(false);

      try {
        const response = await fetch('/api/katalog', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error('Gagal memuat jumlah koleksi.');
        }
        const data = await response.json();
        setTotalBooks(data.length);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setCatalogFallback(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingBooks(false);
        }
      }
    }

    fetchTotalBooks();

    return () => controller.abort();
  }, []);

  const stats = [
    {
      value: String(totalBooks),
      label: catalogFallback ? 'Koleksi buku (data lokal)' : 'Koleksi buku',
    },
    { value: String(ROOM_CONFIG.slots.length), label: 'Slot diskusi / hari' },
    { value: '14 hari', label: 'Masa pinjam' },
  ];

  return (
    <Section id="beranda" tone="paper" ariaLabelledby="hero-heading" className="pt-10 md:pt-14">
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <h1
            id="hero-heading"
            className="font-heading text-[clamp(2.25rem,4.4vw,3.25rem)] leading-[1.12] font-light tracking-[-0.015em] text-ink"
          >
            Ruang baca tenang untuk belajar dan berdiskusi.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-muted">
            Perpustakaan komunitas yang dikelola mahasiswa. Telusuri katalog buku lengkap dengan lokasi rak, cek slot Ruang Diskusi, dan ikuti Klub Baca setiap Jumat sore.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button variant="primary" to="/katalog" className="min-w-[200px]">
              Telusuri Katalog Buku
            </Button>
            <Button variant="secondary" to="/booking" className="min-w-[200px]">
              Booking Ruang Diskusi
            </Button>
          </div>

          {isLoadingBooks && (
            <p className="sr-only" role="status">
              Memuat jumlah koleksi buku...
            </p>
          )}
          <dl className="mt-10 grid grid-cols-1 gap-px border border-line bg-line sm:grid-cols-3">
            {stats.map((item) => (
              <div
                key={item.label}
                className="border-l-4 border-l-brand bg-white p-4"
              >
                <dd className="font-sans text-3xl leading-none font-light tracking-tight text-ink">
                  {item.value}
                </dd>
                <dt className="mt-2 font-mono text-xs text-muted">{item.label}</dt>
              </div>
            ))}
          </dl>
        </div>

        <figure className="lg:col-span-6">
          <div className="border border-line bg-white p-2">
            <img
              src="/img/lib_asset1.jpg"
              alt="Rak buku dan suasana belajar di Ruang Baca Kampus"
              width="739"
              height="415"
              fetchPriority="high"
              className="aspect-[16/11] w-full object-cover"
            />
          </div>
          <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 font-mono text-xs text-muted">
            <span>Gedung Pustaka Utama, Lantai 1</span>
            <span>Senin - Jumat, 08.00 - 20.00 WIB</span>
          </figcaption>
        </figure>
      </div>
    </Section>
  );
}
