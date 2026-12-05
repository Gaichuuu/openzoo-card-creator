import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PageTitle } from '@/components/PageTitle';

const TAB = 'inline-flex items-center h-9 font-title font-normal text-xs tracking-[.07em] uppercase px-4 cursor-pointer';

export function DecksShell({
  title, titleExtra, actions, sideRef, children,
}: {
  sideRef?: (host: HTMLElement | null) => void; 
  title?: string; // a deck's name, on its own page
  titleExtra?: ReactNode; // before the title: a deck's Aura types
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const building = pathname.startsWith('/decks/build');
  const listing = pathname === '/decks' || pathname === '/decks/';
  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-body-text font-body">
      <SiteHeader sticky />
      <div className="flex-1 flex items-start">
      <main className="flex-1 min-w-0 w-full px-4 md:px-6 py-5 md:py-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 mb-5 min-h-9">
          {/* Which game */}
          <label className="relative inline-flex items-center h-9 bg-navy-900 border border-navy-600" title="OpenZoo TCG decks are coming">
            <span className="pl-3 pr-2 font-sans text-[10px] font-semibold uppercase tracking-wider text-gold-400">Game</span>
            <select
              disabled
              value="cryptid-clash"
              aria-label="Game"
              className="input-plain appearance-none h-full bg-transparent! border-0! pl-0 pr-7 font-title font-normal text-xs uppercase tracking-[.07em] text-white disabled:opacity-100 cursor-not-allowed"
              onChange={() => {}}
            >
              <option value="openzoo">OpenZoo TCG</option>
              <option value="cryptid-clash">Cryptid Clash</option>
            </select>
            <svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true" className="pointer-events-none absolute right-3 text-gray-600">
              <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </label>
          {/* The section's two views */}
          <nav className="inline-flex" aria-label="Decks">
            <Link to="/decks" aria-current={listing ? 'page' : undefined} className={`${TAB} ${listing ? 'chip-selected relative z-1' : 'chip-idle'}`}>
              All decks
            </Link>
            <Link to="/decks/build" aria-current={building ? 'page' : undefined} className={`${TAB} -ml-px ${building ? 'chip-selected relative z-1' : 'chip-idle'}`}>
              Deck builder
            </Link>
          </nav>
          <div className="flex-1" />
          {actions}
        </div>
        {title && (
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2 mb-4">
            {titleExtra && <span className="pb-2.5">{titleExtra}</span>}
            <PageTitle>{title}</PageTitle>
          </div>
        )}
        {children}
      </main>
      {sideRef && (
        <aside
          ref={sideRef}
          className="hidden lg:flex flex-col w-90 shrink-0 self-start sticky top-(--site-header-h) h-[calc(100vh-var(--site-header-h))] overflow-hidden bg-navy-900 bg-panel-v border-l border-navy-600"
        />
      )}
      </div>
      <SiteFooter />
    </div>
  );
}

export function LoadState({ error, retry }: { error: string; retry: () => void }) {
  return error ? (
    <div className="border border-navy-600 bg-panel-v px-6 py-10 text-center">
      <p className="m-0 mb-3 text-crimson-300 text-[17px]">{error}</p>
      <button onClick={retry} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4 py-2.25">
        Try again
      </button>
    </div>
  ) : (
    <p className="text-gray-400 text-[17px] py-10 text-center m-0">Loading...</p>
  );
}
