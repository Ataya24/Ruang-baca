import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import Section from '../layout/Section';
import Button from '../ui/Button';

export default function Gallery() {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState(null);
  const dialogRef = useRef(null);

  const fetchGallery = useCallback(async (signal, silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }

    try {
      const response = await fetch('/api/galeri', { signal });
      if (!response.ok) {
        throw new Error('Gagal memuat galeri foto dari database.');
      }
      const data = await response.json();
      setPhotos(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (!silent) {
        setError(err.message || 'Terjadi kesalahan saat memuat galeri.');
      }
    } finally {
      if (!signal?.aborted && !silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchGallery(controller.signal, false);

    const onFocus = () => fetchGallery(controller.signal, true);
    window.addEventListener('focus', onFocus);

    return () => {
      controller.abort();
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchGallery, reloadKey]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) {
      dialog.showModal();
    } else if (!selected && dialog.open) {
      dialog.close();
    }
  }, [selected]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const onPointerUp = (event) => {
      if (pressedOutside && isOutside(event)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <>
      <Section id="galeri" tone="surface" compact ariaLabelledby="galeri-heading">
        <h2
          id="galeri-heading"
          className="font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-normal tracking-tight text-ink"
        >
          Suasana Ruang Baca
        </h2>

        {loading ? (
          <div className="mt-7">
            <p className="mb-3 text-sm text-muted" role="status">
              Memuat galeri foto...
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((skeleton) => (
                <div
                  key={skeleton}
                  className="aspect-[4/3] border border-line bg-white p-4"
                >
                  <div className="h-full w-full bg-surface" />
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="mt-7 flex flex-col items-start justify-between gap-3 border border-danger/30 border-l-4 border-l-danger bg-danger-soft p-5 text-sm text-danger sm:flex-row sm:items-center">
            <p>{error}</p>
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setReloadKey((prev) => prev + 1)}
            >
              Coba lagi
            </Button>
          </div>
        ) : photos.length === 0 ? (
          <div className="mt-7 border border-dashed border-field-border bg-white p-8 text-center text-sm text-muted">
            Belum ada foto di galeri. Tambahkan foto melalui panel admin.
          </div>
        ) : (
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {photos.map((photo) => (
              <div key={photo.id} className="flex flex-col border border-line bg-white">
                <button
                  type="button"
                  onClick={() => setSelected(photo)}
                  aria-label={`Perbesar foto ${photo.caption}`}
                  className="group relative overflow-hidden text-left"
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    width="739"
                    height="415"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute right-0 bottom-0 bg-ink px-3 py-1.5 font-mono text-xs font-medium text-white">
                    {photo.caption}
                  </span>
                </button>

                {photo.deskripsi && (
                  <p className="border-t border-line p-3 text-xs leading-relaxed text-muted">
                    {photo.deskripsi}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="galeri-modal-caption"
        onClose={() => setSelected(null)}
        className="m-auto max-h-[90vh] max-w-4xl overflow-visible bg-transparent p-4 text-white"
      >
        {selected && (
          <figure className="relative border border-white/20 bg-ink p-2">
            <img
              src={selected.src}
              alt={selected.alt}
              width="960"
              height="640"
              className="max-h-[75vh] w-auto object-contain"
            />
            <figcaption
              id="galeri-modal-caption"
              className="px-2 py-2.5 text-center font-mono text-xs font-medium text-sand"
            >
              <span>{selected.caption}</span>
              {selected.deskripsi && (
                <span className="mt-1 block font-sans font-normal text-white/85">
                  {selected.deskripsi}
                </span>
              )}
            </figcaption>
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              aria-label="Tutup tampilan foto"
              className="absolute -top-3 -right-3 inline-flex size-11 items-center justify-center border border-ink bg-white text-ink shadow-md transition-colors hover:bg-sand"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </figure>
        )}
      </dialog>
    </>
  );
}
