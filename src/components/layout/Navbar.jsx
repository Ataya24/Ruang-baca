import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Menu, X } from 'lucide-react';
import { SITE_CONFIG } from '../../config/site';
import { isLibraryOpenWIB } from '../../lib/dates';
import Badge from '../ui/Badge';
import { useActiveSection } from './useActiveSection';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(() => isLibraryOpenWIB());
  const toggleBtnRef = useRef(null);
  const { pathname } = useLocation();
  const activeSectionId = useActiveSection(pathname);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const refresh = () => setIsOpen(isLibraryOpenWIB());
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  function handleSectionClick(sectionId, targetPath) {
    setMenuOpen(false);
    if (pathname === targetPath) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/15 bg-ink text-white">
      <div className="mx-auto flex h-12 max-w-[1312px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            onClick={() => {
              if (pathname === '/') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="inline-flex h-12 items-center font-heading text-base font-semibold tracking-tight text-white transition-colors hover:text-sand focus-visible:outline-white"
          >
            {SITE_CONFIG.shortName}
          </Link>
          <Badge tone={isOpen ? 'sand' : 'neutral'} dot role="status">
            {isOpen ? 'Buka' : 'Tutup'}
          </Badge>
        </div>

        <nav aria-label="Navigasi utama" className="hidden lg:block">
          <ul className="flex list-none items-center text-sm font-normal">
            {SITE_CONFIG.navLinks.map((link) => {
              const isCurrent = activeSectionId === link.sectionId;

              return (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    onClick={() => handleSectionClick(link.sectionId, link.to)}
                    aria-current={isCurrent ? 'location' : undefined}
                    className={`inline-flex h-12 items-center border-b-2 px-3 transition-colors duration-150 focus-visible:outline-white ${
                      isCurrent
                        ? 'border-sand bg-white/10 font-medium text-white'
                        : 'border-transparent text-white/80 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {link.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <button
          ref={toggleBtnRef}
          type="button"
          aria-expanded={menuOpen}
          aria-controls="navigasi-seluler"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-12 items-center gap-2 border-l border-white/15 px-3 text-sm font-normal text-white transition-colors hover:bg-white/10 focus-visible:outline-white lg:hidden"
        >
          {menuOpen ? (
            <>
              <X size={18} aria-hidden="true" />
              <span>Tutup</span>
            </>
          ) : (
            <>
              <Menu size={18} aria-hidden="true" />
              <span>Menu</span>
            </>
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="navigasi-seluler"
          aria-label="Navigasi seluler"
          className="border-t border-white/15 bg-ink px-4 py-2 lg:hidden"
        >
          <ul className="grid divide-y divide-white/10 text-sm font-normal">
            <li>
              <NavLink
                to="/"
                end
                onClick={() => {
                  setMenuOpen(false);
                  if (pathname === '/') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                aria-current={pathname === '/' && !activeSectionId ? 'page' : undefined}
                className={`flex min-h-11 items-center border-l-2 px-3 transition-colors focus-visible:outline-white ${
                  pathname === '/' && !activeSectionId
                    ? 'border-sand bg-white/10 font-medium text-white'
                    : 'border-transparent text-white/85 hover:bg-white/5'
                }`}
              >
                Beranda
              </NavLink>
            </li>
            {SITE_CONFIG.navLinks.map((link) => {
              const isCurrent = activeSectionId === link.sectionId;

              return (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    onClick={() => handleSectionClick(link.sectionId, link.to)}
                    aria-current={isCurrent ? 'location' : undefined}
                    className={`flex min-h-11 items-center border-l-2 px-3 transition-colors focus-visible:outline-white ${
                      isCurrent
                        ? 'border-sand bg-white/10 font-medium text-white'
                        : 'border-transparent text-white/85 hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
