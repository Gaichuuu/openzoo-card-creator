import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { NAV_LINKS } from '@/data/navLinks';
import { useIsMobile } from '@/lib/useIsMobile';

interface SiteHeaderProps {
  sticky?: boolean;
}

export function SiteHeader({ sticky = false }: SiteHeaderProps) {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setMenuOpen(false);
  }
  const [hidden, setHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [menuOpen]);

  useEffect(() => {
    if (!sticky || !isMobile) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      if (Math.abs(delta) < 4) return;
      lastY = y;
      setHidden(delta > 0 && y > 64);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [sticky, isMobile]);

  const slidAway = sticky && hidden && isMobile && !menuOpen;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-header-away', slidAway);
    return () => document.documentElement.removeAttribute('data-header-away');
  }, [slidAway]);

  const linkClass = (to: string) =>
    (pathname.startsWith(to) ? 'text-gold-400' : 'text-gray-400 hover:text-gold-100 transition-colors');

  return (
    <header
      ref={headerRef}
      onClick={(e) => {
        if ((e.target as Element).closest('a')) setMenuOpen(false);
      }}
      className={`${sticky ? 'sticky top-0 z-10 transition-transform duration-200' : 'relative'} ${slidAway ? '-translate-y-full' : ''} bg-navy-950 bg-header-bar shadow-[inset_0_1px_0_rgba(255,247,207,.14)] font-body flex items-center gap-3 md:gap-5.5 h-(--site-header-h) px-4 md:px-6 shrink-0`}
    >
      <div aria-hidden="true" className="absolute left-0 right-0 bottom-0 h-0.5 bg-holo-rule holo-animate pointer-events-none" />
      <Link to="/" className="hover:opacity-80 transition-opacity shrink-0">
        <img src="/assets/ozLogo-header.webp" alt="OpenZoo" width={71} height={26} className="h-6.5 w-auto" />
      </Link>
      <nav className="hidden md:flex gap-5.5 text-[15px]">
        {NAV_LINKS.map(({ label, to }) => (
          <Link key={to} to={to} className={linkClass(to)}>
            {label}
          </Link>
        ))}
      </nav>
      <Link
        to="/create"
        className="btn-primary [--btn-drop:2px] ml-auto md:ml-0 px-3 py-2 md:px-4.5 md:py-2.25 text-xs tracking-[.09em] shrink-0"
      >
        <span className="hidden sm:inline">Card Editor</span>
        <span className="sm:hidden">Create</span>
      </Link>
      <a href="/play/" className="btn-gold [--btn-drop:2px] px-3 py-2 md:px-4.5 md:py-2.25 text-xs tracking-[.09em] shrink-0">
        Play
      </a>
      <div className="hidden md:block flex-1" />
      <button
        onClick={() => setMenuOpen(!menuOpen)}
        className="md:hidden w-11 h-11 -mr-2 flex items-center justify-center text-gray-300 shrink-0"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
      >
        {menuOpen ? (
          <svg viewBox="0 0 20 20" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 5.5h14M3 10h14M3 14.5h14" />
          </svg>
        )}
      </button>
      {menuOpen && (
        <nav className="md:hidden absolute top-full left-0 right-0 z-20 flex flex-col bg-navy-950 border-b border-navy-600 py-1.5">
          {NAV_LINKS.map(({ label, to }) => (
            <Link key={to} to={to} className={`px-5 py-3 text-[15px] ${linkClass(to)}`}>
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
