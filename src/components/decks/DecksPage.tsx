import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { DocumentSnapshot } from 'firebase/firestore';
import { auraIcon, auraLabel, faceUrl, type CcData } from '@/lib/cryptidClash';
import { readDeckCode } from '@/lib/deckCode';
import { kindCounts, sortedLines } from '@/lib/deckRules';
import { getCurrentUid } from '@/lib/auth';
import { openPublishedDeck } from './useDeckStore';
import { fetchDecks } from '@/lib/deckService';
import type { PublishedDeck } from '@/lib/deckRecord';
import { copyText, useCcData } from './useCcData';
import { DecksShell, LoadState } from './DecksShell';
import { AuraRow } from './deckParts';
import { formatDay, useFlash } from './deckUi';

function DeckCards({ deck, data }: { deck: PublishedDeck; data: CcData }) {
  const read = useMemo(() => {
    const got = readDeckCode(deck.code, data.table);
    return 'deck' in got ? { lines: sortedLines(got.deck, data.cards), kinds: kindCounts(got.deck, data.cards) } : null;
  }, [deck.code, data]);
  if (!read || read.lines.length === 0) return null;
  return (
    <>
      <span className="mt-1 block font-sans text-xs text-gray-400 tabular-nums">
        <span className="text-white font-semibold">{read.lines.reduce((n, l) => n + l.count, 0)}</span> cards
        {read.kinds.map((k) => (
          <span key={k.label}>
            <span className="text-gray-600"> / </span>
            <span className="text-body-text">{k.n}</span> {k.label}
          </span>
        ))}
      </span>
      <span className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-x-1.5 gap-y-2">
        {read.lines.map(({ card, art, count }) => (
          <span key={`${card.id}#${art}`} className="block" title={`${count} x ${card.name}`}>
            <img src={faceUrl(card.id, art)} alt={card.name} loading="lazy" decoding="async" width={40} height={56} className="block w-full h-auto rounded-[3px] bg-navy-990" />
            <span className={`mt-1 block text-center font-sans text-[11px] leading-none tabular-nums ${count > 1 ? 'text-gold-100 font-bold' : 'text-gray-400'}`}>
              {count}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

const NOT_A_DECK_TYPE = ['neutral', 'special'];

export function DecksPage() {
  const { data } = useCcData();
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
  const [copied, sayCopied] = useFlash(); // text: the deck's id

  const open = async (d: PublishedDeck) => {
    if (!data) return;
    const read = readDeckCode(d.code, data.table);
    if (!('deck' in read)) {
      navigate(`/decks/${d.id}`);
      return;
    }
    const uid = d.ownerUid ? await getCurrentUid() : null;
    openPublishedDeck(d, read.deck, data, d.ownerUid && d.ownerUid === uid ? 'edit' : 'copy');
    navigate('/decks/build');
  };

  const copy = async (d: PublishedDeck) => {
    sayCopied(d.id, !(await copyText(d.code)));
  };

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
                <div className="group relative h-full flex flex-col bg-panel-v border border-navy-600 hover:border-gold-400 focus-within:border-gold-400 transition-colors">
                  {/* The whole tile opens the deck: one button under its content, which lets the pointer through except the Copy code button. */}
                  <button onClick={() => open(d)} disabled={!data} aria-label={`Open ${d.name} in the deck builder`} className="absolute inset-0 w-full h-full cursor-pointer focus-visible:outline-none" />
                  <div className="relative flex-1 px-4 pt-3 pb-3.5 pointer-events-none">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <AuraRow auras={d.auras} />
                      <span className="font-title font-normal text-white group-hover:text-gold-100 text-[17px] leading-tight uppercase tracking-[.04em] min-w-0 wrap-break-word transition-colors">{d.name}</span>
                      <button
                        onClick={() => copy(d)}
                        title="Copy this deck's code, to import in Cryptid Clash"
                        className={`pointer-events-auto w-21 font-sans text-xs border px-2 py-1 cursor-pointer transition-colors bg-navy-800 ${
                          copied?.text === d.id ? (!copied.bad ? 'border-success-500 text-success-500' : 'border-crimson-400 text-crimson-300') : 'border-navy-600 text-gold-100 hover:border-gold-400 hover:text-white'
                        }`}
                      >
                        <span role="status">{copied?.text === d.id ? (!copied.bad ? 'Copied' : 'Blocked') : 'Copy code'}</span>
                      </button>
                      <span className="ml-auto font-sans text-xs text-gray-400 text-right">
                        {d.creator || 'Anonymous'}
                        <span className="text-gray-600"> / </span>
                        {formatDay(d.createdAt)}
                      </span>
                    </div>
                    {data ? <DeckCards deck={d} data={data} /> : <span className="mt-1 block font-sans text-xs text-gray-400">{d.cardCount} cards</span>}
                  </div>
                </div>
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
    </DecksShell>
  );
}
