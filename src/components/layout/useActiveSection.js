import { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../../config/site';

const HEADER_OFFSET = 88;

// Track which page section currently sits in the viewport reading band.
export function useActiveSection(pathname) {
  const [activeSectionId, setActiveSectionId] = useState(null);

  useEffect(() => {
    const sectionIds = SITE_CONFIG.navLinks.map((link) => link.sectionId);
    const matchedRoute = SITE_CONFIG.navLinks.find((link) => link.to === pathname);

    const resolveActiveSection = () => {
      const elements = sectionIds
        .map((id) => document.getElementById(id))
        .filter(Boolean);

      if (elements.length === 0) {
        setActiveSectionId(null);
        return;
      }

      if (window.scrollY < 120) {
        setActiveSectionId(null);
        return;
      }

      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48;
      if (nearBottom) {
        setActiveSectionId(elements[elements.length - 1].id);
        return;
      }

      let currentId = null;
      for (const el of elements) {
        const top = el.getBoundingClientRect().top;
        if (top <= HEADER_OFFSET + 40) {
          currentId = el.id;
        }
      }

      setActiveSectionId(currentId);
    };

    if (matchedRoute) {
      setActiveSectionId(matchedRoute.sectionId);
    } else if (pathname === '/') {
      setActiveSectionId(null);
    }

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        resolveActiveSection();
      });
    };

    const observer = new IntersectionObserver(resolveActiveSection, {
      rootMargin: `-${HEADER_OFFSET}px 0px -60% 0px`,
      threshold: 0,
    });

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname]);

  return activeSectionId;
}
