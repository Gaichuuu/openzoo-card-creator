import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useEscape } from '@/lib/useEscape';
import { useScrollLock } from '@/lib/useScrollLock';
import { afterCloseAnimations, clearCardOrigin, flightEase, flightTransform, isOnScreen, peekCardOrigin } from '@/lib/cardFlight';
import type { CcCard, CcData } from '@/lib/cryptidClash';
import { trinketUrl } from '@/lib/cryptidClash';
import { deckCodeReason, type Deck } from '@/lib/deckCode';
import { fetchDeck } from '@/lib/deckService';
import { ownsDeck, type PublishedDeck } from '@/lib/deckRecord';
import { groupedLines, total, trinketsOf } from '@/lib/deckRules';
import { CardBackBackdrop } from '@/components/CardBackBackdrop';
import { MODAL_CLOSE_CLASS, MODAL_PANEL_CLASS, MODAL_TITLE_STYLE } from '@/components/modalStyles';
import { copyText } from './useCcData';
import { CostPips } from './CardTile';
import { ZoomDialog } from './DeckDialogs';
import { AuraRow, CardThumb, CreatedLine } from './deckParts';
import { ACTION, useDecodedDeck, useFlash, useOpenInBuilder } from './deckUi';

function CopyCodeButton({ code, className }: { code: string; className: string }) {
  const [copied, say] = useFlash();
  const [blocked, setBlocked] = useState(false);
  if (blocked)
    return (
      <input
        readOnly
        autoFocus
        value={code}
        onFocus={(e) => e.currentTarget.select()}
        aria-label="Deck code: copying was blocked, copy it from here"
        title="Copying was blocked: copy the code from here"
        className="input-plain w-44 bg-navy-950 border border-crimson-400 text-white font-mono text-xs px-2 py-2"
      />
    );
  return (
    <button
      onClick={async () => ((await copyText(code)) ? say('Copied') : setBlocked(true))}
      title="Copy this deck's code, to import in Cryptid Clash"
      className={`${className} ${copied ? 'text-success-500!' : ''}`}
    >
      <span role="status">{copied ? 'Copied' : 'Copy code'}</span>
    </button>
  );
}

const DIALOG_ACTION = 'font-title uppercase px-4 py-2.25 text-xs tracking-[.06em]';

export function DeckActions({
  deck, cards, data, uid, variant = 'tile',
}: {
  deck: PublishedDeck;
  cards: Deck | null;
  data: CcData | null;
  uid: string | null;
  variant?: 'tile' | 'dialog';
}) {
  const open = useOpenInBuilder(deck, cards, data);
  const tile = variant === 'tile';
  return (
    <div className={tile ? 'flex flex-wrap items-center justify-end gap-2' : 'flex flex-wrap gap-2 md:justify-end md:pr-7'}>
      {ownsDeck(deck, uid) && (
        <button onClick={() => open?.('edit')} disabled={!open} className={tile ? ACTION : `btn-primary ${DIALOG_ACTION}`}>
          {tile ? 'Edit' : 'Edit this Deck'}
        </button>
      )}
      <button onClick={() => open?.('copy')} disabled={!open} className={tile ? ACTION : `btn-tertiary ${DIALOG_ACTION}`}>
        {tile ? 'Remix this deck' : 'Remix this Deck'}
      </button>
      <CopyCodeButton code={deck.code} className={tile ? `${ACTION} min-w-26` : `btn-tertiary ${DIALOG_ACTION} min-w-30`} />
    </div>
  );
}

const HEADING = 'm-0 mb-1.5 flex items-baseline gap-2 font-title font-normal text-xs uppercase tracking-[.14em]';
const GROUP_HEADING = `${HEADING} text-gold-400`;

function DeckCardTable({ deck, data, onZoom }: { deck: Deck; data: CcData; onZoom: (card: CcCard, art: number) => void }) {
  const groups = useMemo(() => groupedLines(deck, data.cards), [deck, data.cards]);
  const trinkets = trinketsOf(deck, data.trinkets);
  const sections: { key: string; label: string; n: number; body: ReactNode }[] = [
    ...groups.map((g) => ({
      key: g.label,
      label: g.label,
      n: g.n,
      body: (
        <ul className="list-none m-0 p-0">
          {g.lines.map(({ card, art, count }) => (
            <li key={`${card.id}#${art}`}>
              <button
                onClick={() => onZoom(card, art)}
                className="w-full flex items-center gap-3 -mx-2 px-2 py-0.5 text-left cursor-pointer hover:bg-navy-700/60 focus-visible:bg-navy-700/60 transition-colors"
                aria-label={`Look at ${card.name}, ${count} in the deck`}
              >
                <CardThumb card={card} art={art} count={count} className="w-8 shrink-0" />
                <span className="min-w-0 flex-1 text-[15px] leading-snug text-body-text">
                  {card.name}
                  {art > 0 && <span className="text-gold-500 text-xs"> (alt {art})</span>}
                </span>
                <span className="shrink-0 text-[13px]">
                  <CostPips card={card} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ),
    })),
    {
      key: 'trinkets',
      label: 'Trinkets',
      n: trinkets.length,
      body:
        trinkets.length === 0 ? (
          <p className="m-0 text-gray-400 text-sm">None</p>
        ) : (
          <ul className="list-none m-0 p-0">
            {trinkets.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-1" title={t.text}>
                {t.picture ? <img src={trinketUrl(t.id)} alt="" width={32} height={32} className="w-8 h-8 object-contain shrink-0" /> : <span className="w-8 shrink-0" />}
                <span className="text-[15px] leading-snug text-body-text">{t.name}</span>
              </li>
            ))}
          </ul>
        ),
    },
  ];
  return (
    <div className="font-sans">
      <div className="sm:columns-2 gap-x-8">
        <p className={`${HEADING} text-gray-400 mb-4 break-after-avoid`}>
          Total cards
          <span className="tabular-nums">{total(deck)}</span>
        </p>
        {groups.length === 0 && <p className="m-0 mb-5 text-gray-400 text-sm">This deck has no cards.</p>}
        {sections.map((x) => (
          <section key={x.key} className="break-inside-avoid mb-5">
            <h3 className={GROUP_HEADING}>
              {x.label}
              <span className="text-gray-400 tabular-nums">{x.n}</span>
            </h3>
            {x.body}
          </section>
        ))}
      </div>
    </div>
  );
}

function Message({ children }: { children: ReactNode }) {
  return <div className="px-5 py-6 text-center text-[15px] text-gray-400">{children}</div>;
}

function Retry({ error, retry }: { error: string; retry: () => void }) {
  return (
    <Message>
      <p className="m-0 mb-3 text-crimson-300">{error}</p>
      <button onClick={retry} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4 py-2.25">
        Try again
      </button>
    </Message>
  );
}

export function DeckDetailsDialog({
  id, known, listLoading, data, dataError, retryData, uid, onClose,
}: {
  id: string;
  known?: PublishedDeck;
  listLoading: boolean;
  data: CcData | null;
  dataError: string;
  retryData: () => void;
  uid: string | null;
  onClose: () => void;
}) {
  const [fetched, setFetched] = useState<{ id: string; deck: PublishedDeck | null; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState<{ card: CcCard; art: number } | null>(null);

  useScrollLock();

  useEffect(() => {
    if (known || listLoading) return;
    let stale = false;
    fetchDeck(id)
      .then((d) => {
        if (!stale) setFetched({ id, deck: d, error: '' });
      })
      .catch((e: unknown) => {
        console.warn('The deck could not be loaded:', e);
        if (!stale) setFetched({ id, deck: null, error: 'The deck could not be loaded.' });
      });
    return () => {
      stale = true;
    };
  }, [id, known, listLoading, attempt]);

  const got = fetched && fetched.id === id ? fetched : null;
  const deck = known ?? (got && !got.error ? got.deck : undefined); // undefined: loading; null: no such deck
  const read = useDecodedDeck(deck, data);
  const cards = read && 'deck' in read ? read.deck : null;
  const [tile] = useState(() => peekCardOrigin(id));
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const entrance = useRef<Animation | null>(null);
  const closing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    clearCardOrigin();
    const panel = panelRef.current;
    if (!tile || !panel) return;
    const grow = panel.animate(
      [
        { transform: flightTransform(tile.getBoundingClientRect(), panel.getBoundingClientRect()), opacity: 0.35 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, easing: flightEase() },
    );
    entrance.current = grow;
    return () => grow.cancel();
  }, [tile]);

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    entrance.current?.cancel();
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const hold = { fill: 'forwards' as const };
    const to = tile?.isConnected ? tile.getBoundingClientRect() : null;
    const anims: Animation[] = [];
    if (panel) {
      anims.push(
        to && isOnScreen(to)
          ? panel.animate(
              [
                { transform: 'none', opacity: 1 },
                { transform: flightTransform(to, panel.getBoundingClientRect()), opacity: 0 },
              ],
              { duration: 260, easing: 'cubic-bezier(.5, 0, .2, 1)', ...hold },
            )
          : panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-in', ...hold }),
      );
    }
    if (backdrop) anims.push(backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', ...hold }));
    afterCloseAnimations(anims, () => {
      if (mounted.current) onClose();
    });
  }, [tile, onClose]);

  const close = () => {
    if (!zoom) requestClose();
  };
  useEscape(close);

  const retryFetch = () => {
    setFetched(null);
    setAttempt((n) => n + 1);
  };

  let body: ReactNode;
  if (deck === undefined) body = got?.error ? <Retry error={got.error} retry={retryFetch} /> : <Message>Loading...</Message>;
  else if (deck === null) body = <Message>There is no deck here.</Message>;
  else if (dataError && !data) body = <Retry error={dataError} retry={retryData} />;
  else if (!data) body = <Message>Loading...</Message>;
  else if (cards) body = <DeckCardTable deck={cards} data={data} onZoom={(card, art) => setZoom({ card, art })} />;
  else
    body = (
      <p className="m-0 text-crimson-300 text-[15px]">
        This deck's cards cannot be shown here: {read && 'error' in read ? deckCodeReason(read.error).toLowerCase() : 'its code could not be read'}. The code may still import in the game.
      </p>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 font-body" onClick={close}>
      <div ref={backdropRef} className="oz-fade-in absolute inset-0 pointer-events-none">
        <CardBackBackdrop />
      </div>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={deck ? deck.name : 'Deck'}
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`${tile ? '' : 'oz-panel-in'} relative w-full max-w-3xl max-h-full flex flex-col ${MODAL_PANEL_CLASS}`}
      >
        <header className="relative shrink-0 px-5 md:px-7 pt-5 pb-4.5 border-b border-navy-600 flex flex-col md:flex-row md:items-end gap-4 md:gap-6">
          <button onClick={requestClose} className={`absolute top-2.5 right-3 ${MODAL_CLOSE_CLASS}`} aria-label="Close">
            &times;
          </button>
          <div className="min-w-0 flex-1 pr-6 md:pr-0">
            <div className="flex items-center gap-3">
              {deck && <AuraRow auras={deck.auras} />}
              <h2 className="font-title font-normal text-2xl md:text-[28px] leading-[1.05] m-0 uppercase tracking-[.03em] wrap-break-word" style={MODAL_TITLE_STYLE}>
                {deck ? deck.name : 'Deck'}
              </h2>
            </div>
            {deck && (
              <p className="m-0 mt-1.5">
                <CreatedLine deck={deck} />
              </p>
            )}
          </div>
          {deck && <DeckActions deck={deck} cards={cards} data={data} uid={uid} variant="dialog" />}
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 md:px-7 pt-5 pb-2">{body}</div>
      </div>
      {zoom && <ZoomDialog card={zoom.card} art={zoom.art} onClose={() => setZoom(null)} />}
    </div>
  );
}
