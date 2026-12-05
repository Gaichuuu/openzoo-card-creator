import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { DocumentSnapshot } from 'firebase/firestore';
import { auraIcon, auraLabel, trinketUrl, type CcData } from '@/lib/cryptidClash';
import { sortedLines, trinketsOf } from '@/lib/deckRules';
import { useAuthUid } from '@/lib/auth';
import { rememberCardOrigin } from '@/lib/cardFlight';
import { fetchDecks } from '@/lib/deckService';
import type { PublishedDeck } from '@/lib/deckRecord';
import { useCcData } from './useCcData';
import { DecksShell, LoadState } from './DecksShell';
import { AuraRow, CardThumb, CreatedLine } from './deckParts';
import { useDecodedDeck } from './deckUi';
import { DeckActions, DeckDetailsDialog } from './DeckDetails';

function DeckTile({ deck, data, uid, onOpen }: { deck: PublishedDeck; data: CcData | null; uid: string | null; onOpen: (tile: HTMLElement | null) => void }) {
  const read = useDecodedDeck(deck, data);
  const cards = read && 'deck' in read ? read.deck : null;
  const lines = useMemo(() => (cards && data ? sortedLines(cards, data.cards) : []), [cards, data]);
  const trinkets = cards && data ? trinketsOf(cards, data.trinkets) : [];
  return (
    <div className="group relative h-full flex flex-col bg-panel-v border border-navy-600 hover:border-gold-400 focus-within:border-gold-400 transition-colors">
      <button onClick={(e) => onOpen(e.currentTarget.parentElement)} aria-label={`See ${deck.name}`} className="absolute inset-0 w-full h-full cursor-pointer focus-visible:outline-none" />
      <div className="relative flex-1 flex flex-col px-4 pt-3 pb-3.5 pointer-events-none">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <AuraRow auras={deck.auras} />
              <span className="font-title font-normal text-white group-hover:text-gold-100 text-[17px] leading-tight uppercase tracking-[.04em] min-w-0 wrap-break-word transition-colors">{deck.name}</span>
            </div>
            <CreatedLine deck={deck} className="block mt-0.5" />
          </div>
          <div className="ml-auto pointer-events-auto">
            <DeckActions deck={deck} cards={cards} data={data} uid={uid} />
          </div>
        </div>
        {lines.length > 0 ? (
          <span className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-x-2 gap-y-3 pr-1 pb-1">
            {lines.map(({ card, art, count }) => (
              <span key={`${card.id}#${art}`} title={`${count} x ${card.name}`}>
                <CardThumb card={card} art={art} count={count} />
              </span>
            ))}
            {trinkets.map((t) =>
              t.picture ? (
                <img key={t.id} src={trinketUrl(t.id)} alt={t.name} title={t.name} loading="lazy" decoding="async" width={40} height={40} className="self-center w-full h-auto object-contain" />
              ) : (
                <span key={t.id} title={t.name} className="self-center font-sans text-[11px] leading-tight text-gray-300">{t.name}</span>
              ),
            )}
          </span>
        ) : (
          <span className="mt-1 block font-sans text-xs text-gray-400">{deck.cardCount} cards</span>
        )}
      </div>
    </div>
  );
}

const NOT_A_DECK_TYPE = ['neutral', 'special'];

export function DecksPage() {
  const { data, error: dataError, retry: retryData } = useCcData();
  const [aura, setAura] = useState('');
  const [attempt, setAttempt] = useState(0);
  const asked = `${aura}#${attempt}`;
  const [got, setGot] = useState<{ asked: string; decks: PublishedDeck[]; next: DocumentSnapshot | null; error: string } | null>(null);
  const current = got && got.asked === asked ? got : null;
  const decks = current && !(current.error && current.decks.length === 0) ? current.decks : null;
  const next = current ? current.next : null;
  const error = current ? current.error : '';
  const [more, setMore] = useState(false);
  const navigate = useNavigate();
  const { id: openId } = useParams();
  const location = useLocation();
  const openedHere = (location.state as { fromList?: boolean } | null)?.fromList === true;
  const uid = useAuthUid();

  useEffect(() => {
    let stale = false;
    fetchDecks({ aura: aura || undefined })
      .then((page) => {
        if (!stale) setGot({ asked, decks: page.decks, next: page.next, error: '' });
      })
      .catch((e: unknown) => {
        console.warn('The decks could not be loaded:', e);
        if (!stale) setGot({ asked, decks: [], next: null, error: 'The decks could not be loaded.' });
      });
    return () => {
      stale = true;
    };
  }, [aura, asked]);

  const loadMore = async () => {
    if (!current || !current.next || more) return;
    setMore(true);
    try {
      const page = await fetchDecks({ aura: aura || undefined }, current.next);
      setGot((have) => (have && have.asked === asked ? { asked, decks: [...have.decks, ...page.decks], next: page.next, error: '' } : have));
    } catch (e) {
      console.warn('More decks could not be loaded:', e);
      setGot((have) => (have && have.asked === asked ? { ...have, error: 'More decks could not be loaded.' } : have));
    } finally {
      setMore(false);
    }
  };

  return (
    <DecksShell
      actions={
        data && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Aura type">
            <button onClick={() => setAura('')} aria-pressed={aura === ''} className={`font-title font-normal text-[11px] tracking-[.07em] px-2.5 h-9 cursor-pointer ${aura === '' ? 'chip-selected' : 'chip-idle'}`}>
              ALL
            </button>
            {data.aura_types.filter((a) => !NOT_A_DECK_TYPE.includes(a)).map((a) => (
              <button
                key={a}
                onClick={() => setAura(aura === a ? '' : a)}
                aria-pressed={aura === a}
                title={auraLabel(a)}
                className={`w-9 h-9 flex items-center justify-center cursor-pointer rounded-sm ${aura === a ? 'chip-selected' : 'chip-idle'}`}
              >
                <img src={auraIcon(a)} alt={auraLabel(a)} width={22} height={22} className={`w-5.5 h-5.5 object-contain ${aura === a ? '' : 'opacity-70'}`} />
              </button>
            ))}
          </div>
        )
      }
    >
      {decks === null ? (
        <LoadState error={error} retry={() => setAttempt((n) => n + 1)} />
      ) : decks.length === 0 ? (
        <div className="border border-dashed border-gold-600 px-6 py-12 text-center text-[17px] text-gray-400">
          {aura ? `No published deck uses ${auraLabel(aura)} yet.` : 'No decks have been published yet.'}{' '}
          <Link to="/decks/build" className="text-gold-400 hover:text-gold-100">
            Build one
          </Link>
        </div>
      ) : (
        <>
          <ul className="list-none m-0 p-0 grid gap-4 grid-cols-1 xl:grid-cols-2">
            {decks.map((d) => (
              <li key={d.id}>
                <DeckTile
                  deck={d}
                  data={data}
                  uid={uid}
                  onOpen={(tile) => {
                    rememberCardOrigin(d.id, tile);
                    navigate(`/decks/${d.id}`, { state: { fromList: true } });
                  }}
                />
              </li>
            ))}
          </ul>
          {error && <p className="mt-4 text-center text-crimson-300">{error}</p>}
          {next && (
            <div className="mt-5 text-center">
              <button onClick={loadMore} disabled={more} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4.5 py-2.25">
                {more ? 'Loading...' : 'Show more'}
              </button>
            </div>
          )}
        </>
      )}
      {openId && (
        <DeckDetailsDialog
          id={openId}
          known={decks?.find((d) => d.id === openId)}
          listLoading={current === null}
          data={data}
          dataError={dataError}
          retryData={retryData}
          uid={uid}
          onClose={() => (openedHere ? navigate(-1) : navigate('/decks', { replace: true }))}
        />
      )}
    </DecksShell>
  );
}
