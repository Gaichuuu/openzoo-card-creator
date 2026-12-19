import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { KINDS, NO_FILTER, SORTS, auraIcon, auraLabel, filterCards, setsOf, terrasOf, traitsOf, type CcCard, type CcData, type PoolFilter, type Sort } from '@/lib/cryptidClash';
import type { Deck } from '@/lib/deckCode';
import { countOf, whyNot } from '@/lib/deckRules';
import { CardHoverBox, CardTile } from './CardTile';

const SELECT = 'input-plain font-sans text-sm px-2 py-1.5 min-w-0';
const PAGE = 120;

type Hovered = { card: CcCard; at: DOMRect };
interface HoverHandle {
  show: (h: Hovered | null) => void;
}
const REST_MS = 140;

function HoverBox({ ref }: { ref: Ref<HoverHandle> }) {
  const [hover, setHover] = useState<Hovered | null>(null);
  const wait = useRef(0);
  useImperativeHandle(ref, () => ({
    show: (h) => {
      window.clearTimeout(wait.current);
      if (h) wait.current = window.setTimeout(() => setHover(h), REST_MS);
      else setHover((had) => (had ? null : had));
    },
  }), []);
  useEffect(() => {
    const hide = () => {
      window.clearTimeout(wait.current);
      setHover((had) => (had ? null : had));
    };
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      window.removeEventListener('scroll', hide);
      window.clearTimeout(wait.current);
    };
  }, []);
  return hover ? <CardHoverBox card={hover.card} at={hover.at} /> : null;
}

interface CardPoolProps {
  data: CcData;
  deck: Deck;
  onAdd: (card: CcCard, art: number) => void;
  onRemove: (card: CcCard, art: number) => void;
  onZoom: (card: CcCard, art: number) => void;
}

export function CardPool({ data, deck, onAdd, onRemove, onZoom }: CardPoolProps) {
  const [filter, setFilter] = useState<PoolFilter>(NO_FILTER);
  const [shown, setShown] = useState(PAGE);
  const box = useRef<HoverHandle>(null);
  const onHover = useCallback((card: CcCard | null, _art: number, at: DOMRect | null) => box.current?.show(card && at ? { card, at } : null), []);
  const set = (part: Partial<PoolFilter>) => {
    setFilter((f) => ({ ...f, ...part }));
    setShown(PAGE);
  };
  const terras = useMemo(() => terrasOf(data.cards), [data.cards]);
  const traits = useMemo(() => traitsOf(data.cards), [data.cards]);
  const sets = useMemo(() => setsOf(data.cards), [data.cards]);
  const tiles = useMemo(
    () => filterCards(data.cards, filter).flatMap((card) => card.arts.map((art) => ({ card, art }))),
    [data.cards, filter],
  );
  const filtered = filter !== NO_FILTER && JSON.stringify(filter) !== JSON.stringify(NO_FILTER);

  return (
    <section className="min-w-0">
      <div className="flex flex-col gap-2.5 mb-4 lg:sticky lg:top-(--site-header-h) lg:z-5 lg:bg-navy-950 lg:-mx-6 lg:px-6 lg:-mt-2 lg:pt-2 lg:pb-3 lg:border-b lg:border-navy-700">
        <div className="grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_170px_150px_110px_120px] gap-2">
          <input
            type="search"
            value={filter.search}
            onChange={(e) => set({ search: e.target.value })}
            maxLength={50}
            placeholder="Search name or text"
            aria-label="Search cards by name or rules text"
            className="input-plain font-sans text-sm px-2 py-1.5 col-span-2 md:col-span-1 min-w-0"
          />
          <select value={filter.terra} onChange={(e) => set({ terra: e.target.value })} aria-label="Terra" className={SELECT}>
            <option value="">Terra: any</option>
            {terras.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select value={filter.trait} onChange={(e) => set({ trait: e.target.value })} aria-label="Traits" className={SELECT}>
            <option value="">Traits: any</option>
            {traits.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select value={filter.set} onChange={(e) => set({ set: e.target.value })} aria-label="Set" className={SELECT}>
            <option value="">Set: any</option>
            {sets.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={filter.sort} onChange={(e) => set({ sort: e.target.value as Sort })} aria-label="Sort" className={SELECT}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                Sort: {s}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Card type and Aura types">
          {KINDS.map((k) => (
            <button
              key={k}
              onClick={() => set({ kind: k })}
              aria-pressed={filter.kind === k}
              className={`font-title font-normal text-[11px] tracking-[.07em] px-2.5 py-1.5 cursor-pointer ${filter.kind === k ? 'chip-selected' : 'chip-idle'}`}
            >
              {k}
            </button>
          ))}
          <span className="w-1.5" aria-hidden="true" />
          {data.aura_types.map((a) => {
            const on = filter.auras.includes(a);
            return (
              <button
                key={a}
                onClick={() => set({ auras: on ? filter.auras.filter((x) => x !== a) : [...filter.auras, a] })}
                aria-pressed={on}
                title={auraLabel(a)}
                className={`w-9 h-9 flex items-center justify-center cursor-pointer rounded-sm ${on ? 'chip-selected' : 'chip-idle'}`}
              >
                <img src={auraIcon(a)} alt={auraLabel(a)} width={22} height={22} className={`w-5.5 h-5.5 object-contain ${on ? '' : 'opacity-70'}`} />
              </button>
            );
          })}
          <span className="ml-auto flex items-center gap-3 pl-2 text-xs text-gray-400 font-sans tabular-nums">
            {filtered && (
              <button onClick={() => set(NO_FILTER)} className="text-gold-400 hover:text-gold-100 cursor-pointer">
                Clear filters
              </button>
            )}
            <span>
              {tiles.length} {tiles.length === 1 ? 'card' : 'cards'}
            </span>
          </span>
        </div>
      </div>

      {tiles.length === 0 ? (
        <div className="border border-dashed border-gold-600 p-8 text-center text-gray-400">
          No card matches these filters.{' '}
          <button onClick={() => set(NO_FILTER)} className="text-gold-400 hover:text-gold-100 cursor-pointer">
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-2 grid-cols-3 sm:gap-3 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] md:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
            {tiles.slice(0, shown).map(({ card, art }) => (
              <CardTile
                key={`${card.id}#${art}`}
                card={card}
                art={art}
                count={countOf(deck, card.id, art)}
                total={countOf(deck, card.id)}
                whyNot={whyNot(deck, card, art)}
                onAdd={onAdd}
                onRemove={onRemove}
                onZoom={onZoom}
                onHover={onHover}
              />
            ))}
          </div>
          {shown < tiles.length && (
            <div className="mt-4 text-center">
              <button onClick={() => setShown((n) => n + PAGE)} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4.5 py-2.25">
                Show more ({tiles.length - shown} left)
              </button>
            </div>
          )}
        </>
      )}
      <HoverBox ref={box} />
    </section>
  );
}
