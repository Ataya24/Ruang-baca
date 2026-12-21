import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { clubSchedule as fallbackSchedule } from '../../data/schedule';
import { getUpcomingFridays } from '../../lib/dates';
import Section from '../layout/Section';
import Badge from '../ui/Badge';

export default function ClubSchedule() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchSchedule() {
      setLoading(true);
      setUsingFallback(false);

      try {
        const response = await fetch('/api/klub-baca', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error('Gagal memuat jadwal klub baca.');
        }
        const data = await response.json();
        setItems(data);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setItems(fallbackSchedule);
        setUsingFallback(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchSchedule();

    return () => controller.abort();
  }, []);

  const upcomingDates = useMemo(
    () => getUpcomingFridays(items.length),
    [items.length]
  );

  return (
    <Section id="klub-baca" tone="surface" ariaLabelledby="klub-baca-heading">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <h2
            id="klub-baca-heading"
            className="font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-normal tracking-tight text-ink"
          >
            Jadwal Klub Baca
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted">
            Diskusi terbuka setiap Jumat pukul 16.00 sampai 18.00 WIB di Ruang Diskusi.
          </p>
        </div>
        <span className="font-mono text-xs text-muted">
          Slot Jumat 16.00 otomatis dipesan untuk Klub Baca
        </span>
      </div>

      {usingFallback && (
        <p className="mt-4 font-mono text-xs text-muted">
          Menampilkan jadwal lokal karena server database belum merespons.
        </p>
      )}

      {loading ? (
        <div className="mt-8">
          <p className="mb-3 text-sm text-muted" role="status">
            Memuat jadwal Klub Baca...
          </p>
          <div className="grid gap-3">
            {[1, 2, 3].map((skeleton) => (
              <div key={skeleton} className="h-24 border border-line bg-white p-5">
                <div className="h-4 w-40 bg-line" />
                <div className="mt-3 h-5 w-2/3 bg-line" />
              </div>
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        <p className="mt-8 border border-dashed border-field-border bg-white p-8 text-center text-sm text-muted">
          Belum ada jadwal Klub Baca terbaru.
        </p>
      ) : (
        <ol className="mt-8 grid gap-3">
          {items.map((item, index) => {
            const dateInfo = upcomingDates[index];
            const isNearest = index === 0;
            const targetBookId = item.bukuId ?? item.id;

            return (
              <li
                key={item.id}
                className={`flex flex-col gap-4 border p-5 transition-colors sm:flex-row sm:items-center ${
                  isNearest
                    ? 'border-line border-l-4 border-l-brand bg-white'
                    : 'border-line bg-white hover:border-ink/40'
                }`}
              >
                <div
                  className={`flex w-16 shrink-0 flex-col items-center justify-center border py-2.5 text-center ${
                    isNearest
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-surface text-ink'
                  }`}
                >
                  <span className="font-mono text-2xl leading-none font-medium">
                    {dateInfo.dayNumber}
                  </span>
                  <span
                    className={`mt-1 font-mono text-xs uppercase ${
                      isNearest ? 'text-sand' : 'text-muted'
                    }`}
                  >
                    {dateInfo.monthShort}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted">
                      {dateInfo.fullLabel} · 16.00 WIB
                    </span>
                    {isNearest && <Badge tone="sand">Jadwal terdekat</Badge>}
                  </div>

                  <h3 className="mt-1 font-heading text-lg font-medium tracking-tight text-ink">
                    <Link
                      to={`/katalog#buku-${targetBookId}`}
                      className="transition-colors hover:text-brand hover:underline"
                    >
                      {item.judul}
                    </Link>
                  </h3>
                  <p className="mt-0.5 text-sm text-muted">
                    oleh {item.penulis} · Moderator: {item.pembahas}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-muted sm:max-w-xs sm:text-right">
                  {item.catatan}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </Section>
  );
}
