import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CcCard, CcData } from '@/lib/cryptidClash';
import { deckCodeReason, type Deck } from '@/lib/deckCode';
import { fetchDeck } from '@/lib/deckService';
import type { PublishedDeck } from '@/lib/deckRecord';
import { isMeaningfullyUpdated } from '@/lib/publishUtils';
import { openPublishedDeck } from './useDeckStore';
import { copyText } from './useCcData';
import { DeckList } from './DeckList';
import { Dialog, ZoomDialog } from './DeckDialogs';
import { AuraRow, DeckMetaLine } from './deckParts';
import { ACTION, formatDay, useDecodedDeck, useFlash } from './deckUi';

export function DeckActions({ deck, cards, data, mine }: { deck: PublishedDeck; cards: Deck | null; data: CcData | null; mine: boolean }) {
  const navigate = useNavigate();
  const [copied, say] = useFlash();
  const open = (as: 'edit' | 'copy') => {
    if (!cards || !data) return;
    openPublishedDeck(deck, cards, data, as);
    navigate('/decks/build');
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={async () => say(deck.id, !(await copyText(deck.code)))}
        title="Copy this deck's code, to import in Cryptid Clash"
        className={`${ACTION} min-w-26 ${copied ? (copied.bad ? 'text-crimson-300!' : 'text-success-500!') : ''}`}
      >
        <span role="status">{copied ? (copied.bad ? 'Copy blocked' : 'Copied') : 'Copy code'}</span>
      </button>
      <button onClick={() => open('copy')} disabled={!cards} className="btn-gold font-title uppercase text-[11px] tracking-[.07em] px-3 py-2">
        Remix this deck
      </button>
      {mine && (
        <button onClick={() => open('edit')} disabled={!cards} className={ACTION}>
          Edit
        </button>
      )}
    </div>
  );
}

export function DeckDetailsDialog({ id, known, data, uid, onClose }: { id: string; known?: PublishedDeck; data: CcData | null; uid: string | null; onClose: () => void }) {
  const [fetched, setFetched] = useState<{ id: string; deck: PublishedDeck | null; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState<{ card: CcCard; art: number } | null>(null);

  useEffect(() => {
    if (known) return;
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
  }, [id, known, attempt]);

  const got = fetched && fetched.id === id ? fetched : null;
  const deck = known ?? (got && !got.error ? got.deck : undefined); 
  const read = useDecodedDeck(deck, data);
  const cards = read && 'deck' in read ? read.deck : null;
  const mine = !!deck && !!deck.ownerUid && deck.ownerUid === uid;
  const close = () => {
    if (!zoom) onClose();
  };

  let body;
  if (deck === undefined)
    body = got?.error ? (
      <div className="py-6 text-center">
        <p className="m-0 mb-3 text-crimson-300 text-[17px]">{got.error}</p>
        <button onClick={() => setAttempt((n) => n + 1)} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4 py-2.25">
          Try again
        </button>
      </div>
    ) : (
      <p className="m-0 py-6 text-center text-gray-400 text-[17px]">Loading...</p>
    );
  else if (deck === null) body = <p className="m-0 py-6 text-center text-gray-400 text-[17px]">There is no deck here.</p>;
  else
    body = (
      <>
        <DeckMetaLine deck={deck} />
        {isMeaningfullyUpdated(deck.createdAt, deck.updatedAt) && <p className="m-0 text-[13px] text-gray-500">Updated {formatDay(deck.updatedAt)}</p>}
        <div className="mt-3 mb-4">
          <DeckActions deck={deck} cards={cards} data={data} mine={mine} />
        </div>
        {!data ? (
          <p className="m-0 py-4 text-center text-gray-400">Loading...</p>
        ) : cards ? (
          <DeckList data={data} deck={cards} readOnly grouped onZoom={(card, art) => setZoom({ card, art })} />
        ) : (
          <p className="text-crimson-300 text-[17px]">
            This deck's cards cannot be shown here: {read && 'error' in read ? deckCodeReason(read.error).toLowerCase() : 'its code could not be read'}. The code may still import in the game.
          </p>
        )}
      </>
    );

  return (
    <Dialog title={deck ? deck.name : 'Deck'} titleExtra={deck ? <AuraRow auras={deck.auras} /> : undefined} onClose={close} wide>
      {body}
      {zoom && <ZoomDialog card={zoom.card} art={zoom.art} onClose={() => setZoom(null)} />}
    </Dialog>
  );
}
