import { Link } from 'react-router';
import { SITE_CONFIG } from '../../config/site';

export default function Footer() {
  return (
    <footer className="border-t border-white/15 bg-ink py-12 text-white">
      <div className="mx-auto max-w-[1312px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              to="/"
              className="font-heading text-xl font-medium tracking-tight text-white transition-colors hover:text-sand focus-visible:outline-white"
            >
              {SITE_CONFIG.name}
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/75">
              {SITE_CONFIG.tagline}
            </p>
          </div>

          <nav aria-label="Tautan cepat" className="md:col-span-4">
            <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-sand">
              Navigasi
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 text-sm text-white/80">
              {SITE_CONFIG.navLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="inline-flex min-h-11 items-center transition-colors hover:text-sand hover:underline focus-visible:outline-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3">
            <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-sand">
              Ikuti Kami
            </h2>
            {SITE_CONFIG.socials.length > 0 ? (
              <div className="mt-3 flex gap-2">
                {SITE_CONFIG.socials.map((social) => (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex size-11 items-center justify-center border border-white/20 bg-white/5 text-white transition-colors hover:border-sand hover:text-sand focus-visible:outline-white"
                  >
                    {social.label}
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/75">
                Tautan media sosial resmi akan segera hadir.
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-white/15 pt-6 font-mono text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; 2026 {SITE_CONFIG.name}.</p>
          <p>{SITE_CONFIG.hoursLabel}</p>
        </div>
      </div>
    </footer>
  );
}
