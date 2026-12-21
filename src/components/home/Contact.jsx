import { useState } from 'react';
import { Check, Clock, Copy, Mail, MapPin, MessageCircle } from 'lucide-react';
import { SITE_CONFIG } from '../../config/site';
import { ROOM_CONFIG } from '../../config/room';
import { isLibraryOpenWIB } from '../../lib/dates';
import Section from '../layout/Section';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

export default function Contact() {
  const [copied, setCopied] = useState(false);
  const isOpen = isLibraryOpenWIB();

  const hasValidWhatsApp =
    Boolean(ROOM_CONFIG.whatsappNumber) &&
    /^\d{10,15}$/.test(ROOM_CONFIG.whatsappNumber);

  const waHref = hasValidWhatsApp
    ? `https://wa.me/${ROOM_CONFIG.whatsappNumber}?text=${encodeURIComponent(
        'Halo pengurus Ruang Baca Kampus, saya ingin bertanya informasi layanan.'
      )}`
    : null;

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(
        `${SITE_CONFIG.address}, ${SITE_CONFIG.addressNote}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Section id="kontak" tone="paper" ariaLabelledby="kontak-heading">
      <div className="max-w-xl">
        <h2
          id="kontak-heading"
          className="font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-normal tracking-tight text-ink"
        >
          Kontak &amp; Lokasi
        </h2>
        <p className="mt-2 text-base leading-relaxed text-muted">
          Kunjungi langsung ruang baca kami atau hubungi pengurus melalui email dan WhatsApp.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <article className="flex flex-col justify-between border border-line bg-white p-6 lg:col-span-7">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                <MapPin size={14} aria-hidden="true" className="text-brand" />
                Alamat Ruang Baca
              </p>
              <h3 className="mt-2 font-heading text-xl font-medium tracking-tight text-ink">
                {SITE_CONFIG.address}
              </h3>
              <p className="mt-1 text-sm text-muted">{SITE_CONFIG.addressNote}</p>
            </div>

            <div className="border-t border-line pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                  <Clock size={14} aria-hidden="true" className="text-brand" />
                  Jam Operasional
                </p>
                <Badge tone={isOpen ? 'success' : 'danger'} dot>
                  {isOpen ? 'Sedang buka' : 'Sedang tutup'}
                </Badge>
              </div>
              <p className="mt-2 text-sm font-medium text-ink">
                {SITE_CONFIG.hoursLabel}
              </p>
              <p className="mt-1 text-sm text-muted">{SITE_CONFIG.closedLabel}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <Button
              variant="tertiary"
              size="sm"
              onClick={handleCopyAddress}
              className="w-full sm:w-auto"
            >
              {copied ? (
                <>
                  <Check size={15} aria-hidden="true" />
                  Alamat tersalin
                </>
              ) : (
                <>
                  <Copy size={15} aria-hidden="true" />
                  Salin alamat
                </>
              )}
            </Button>
            <p className="font-mono text-xs text-muted">
              Semua jadwal mengikuti waktu Indonesia Barat (WIB).
            </p>
            <span className="sr-only" aria-live="polite">
              {copied ? 'Alamat berhasil disalin ke papan klip.' : ''}
            </span>
          </div>
        </article>

        <article className="flex flex-col justify-between border border-line border-l-4 border-l-brand bg-white p-6 lg:col-span-5">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
              <Mail size={14} aria-hidden="true" className="text-brand" />
              Layanan Pengurus
            </p>
            <h3 className="mt-2 font-heading text-xl font-medium tracking-tight text-ink">
              Hubungi Pengurus
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Untuk konfirmasi booking ruang diskusi, cek ketersediaan buku, atau usulan koleksi baru.
            </p>
            <p className="mt-4 text-sm text-muted">
              Email:{' '}
              <a
                href={`mailto:${SITE_CONFIG.email}`}
                className="font-mono font-medium text-brand underline-offset-4 hover:underline"
              >
                {SITE_CONFIG.email}
              </a>
            </p>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            {waHref ? (
              <Button
                variant="primary"
                size="md"
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <span>Chat Pengurus via WhatsApp</span>
                <MessageCircle size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="primary" size="md" disabled className="w-full">
                <span>Chat Pengurus via WhatsApp</span>
                <MessageCircle size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        </article>
      </div>
    </Section>
  );
}
