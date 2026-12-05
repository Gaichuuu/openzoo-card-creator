import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CcCard } from '@/lib/cryptidClash';
import { deckCodeReason, readDeckCode, writeDeckCode } from '@/lib/deckCode';
import { fetchDeck } from '@/lib/deckService';
import type { PublishedDeck } from '@/lib/deckRecord';
import { isMeaningfullyUpdated } from '@/lib/publishUtils';
import { useAuthUid } from '@/lib/auth';
import { total } from '@/lib/deckRules';
import { openPublishedDeck, useDeckStore } from './useDeckStore';
import { copyText, useCcData } from './useCcData';
import { DecksShell, LoadState } from './DecksShell';
import { DeckList } from './DeckList';
import { ZoomDialog } from './DeckDialogs';
import { AuraRow, DeckMetaLine } from './deckParts';
import { ACTION, formatDay, useFlash } from './deckUi';

export function DeckPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const uid = useAuthUid();
  const { data, error: dataError, retry: retryData } = useCcData();
  const [attempt, setAttempt] = useState(0);
  const asked = `${id}#${attempt}`;
  const [got, setGot] = useState<{ asked: string; deck: PublishedDeck | null; error: string } | null>(null);
  const deck = got && got.asked === asked && !got.error ? got.deck : undefined; // undefined: loading; null: no such deck
  const error = got && got.asked === asked ? got.error : '';
  const [zoom, setZoom] = useState<{ card: CcCard; art: number } | null>(null);
  const [flash, say] = useFlash();
  const [asking, setAsking] = useState<'open' | 'edit' | null>(null);
  const building = useDeckStore((s) => s.deck);

  useEffect(() => {
    let stale = false;
    fetchDeck(id)
      .then((d) => {
        if (!stale) setGot({ asked, deck: d, error: '' });
      })
      .catch((e: unknown) => {
        console.warn('The deck could not be loaded:', e);
        if (!stale) setGot({ asked, deck: null, error: 'The deck could not be loaded.' });
      });
    return () => {
      stale = true;
    };
  }, [id, asked]);

  const read = useMemo(() => (deck && data ? readDeckCode(deck.code, data.table) : null), [deck, data]);
  const cards = read && 'deck' in read ? read.deck : null;
  const mine = !!deck && !!deck.ownerUid && deck.ownerUid === uid;
  const inProgress = useMemo(
    () => (data && cards ? total(building) > 0 && writeDeckCode(building, data.table) !== writeDeckCode(cards, data.table) : false),
    [data, cards, building],
  );

  const openInBuilder = (as: 'open' | 'edit') => {
    if (!deck || !data || !cards) return;
    openPublishedDeck(deck, cards, data, as === 'edit' ? 'edit' : 'copy');
    navigate('/decks/build');
  };

  let body;
  if (!data) body = <LoadState error={dataError} retry={retryData} />;
  else if (deck === undefined) body = <LoadState error={error} retry={() => setAttempt((n) => n + 1)} />;
  else if (deck === null)
    body = (
      <div className="border border-dashed border-gold-600 px-6 py-12 text-center text-[17px] text-gray-400">
        There is no deck here.{' '}
        <Link to="/decks" className="text-gold-400 hover:text-gold-100">
          See all decks
        </Link>
      </div>
    );
  else
    body = (
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1">
          <DeckMetaLine deck={deck} />
        </div>
        {isMeaningfullyUpdated(deck.createdAt, deck.updatedAt) && (
          <p className="m-0 text-[13px] text-gray-500">Updated {formatDay(deck.updatedAt)}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-gold font-title uppercase text-[11px] tracking-[.07em] px-3.5 py-2" onClick={async () => ((await copyText(deck.code)) ? say('Code copied: import it in Cryptid Clash') : say('Copying was blocked: select the code below', true))}>
            Copy code
          </button>
          <button className={ACTION} disabled={!cards} onClick={() => (inProgress ? setAsking('open') : openInBuilder('open'))}>
            Open in builder
          </button>
          {mine && (
            <button className={ACTION} disabled={!cards} onClick={() => (inProgress ? setAsking('edit') : openInBuilder('edit'))}>
              Edit
            </button>
          )}
        </div>
        {asking && (
          <div className="mt-3 border border-gold-600 bg-panel-v p-3 flex flex-wrap items-center gap-3 text-[15px]">
            <span className="flex-1 min-w-52">This replaces the deck you are building in the deck builder.</span>
            <button className="btn-gold font-title uppercase text-[11px] tracking-[.07em] px-3 py-2" onClick={() => openInBuilder(asking)}>
              Replace it
            </button>
            <button className={ACTION} onClick={() => setAsking(null)}>
              Cancel
            </button>
          </div>
        )}
        <p className={`m-0 mt-2 h-5 text-sm ${flash?.bad ? 'text-crimson-300' : 'text-success-500'}`} role="status">
          {flash?.text}
        </p>
        <label className="flex flex-col gap-1 mb-5">
          <span className="text-xs text-gray-500 font-sans">Deck code</span>
          <input readOnly value={deck.code} onFocus={(e) => e.target.select()} className="input-plain font-mono text-xs px-2 py-1.5" aria-label="Deck code" />
        </label>

        {cards ? (
          <div className="bg-panel-v border border-navy-600 p-4">
            <DeckList data={data} deck={cards} readOnly onZoom={(card, art) => setZoom({ card, art })} />
          </div>
        ) : (
          <p className="text-crimson-300 text-[17px]">
            This deck's cards cannot be shown here: {read && 'error' in read ? deckCodeReason(read.error).toLowerCase() : 'its code could not be read'}. The code may still import in the game.
          </p>
        )}
      </div>
    );

  return (
    <DecksShell title={deck ? deck.name : 'Deck'} titleExtra={deck ? <AuraRow auras={deck.auras} size="lg" /> : undefined}>
      {body}
      {zoom && <ZoomDialog card={zoom.card} art={zoom.art} onClose={() => setZoom(null)} />}
    </DecksShell>
  );
}
