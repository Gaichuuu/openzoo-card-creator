import { useMemo } from 'react';
import { faceUrl, trinketUrl, type CcCard, type CcData } from '@/lib/cryptidClash';
import { DECK_NAME_MAX, type Deck } from '@/lib/deckCode';
import { MAX_TRINKETS, MIN_CARDS, aurasOf, groupedLines, kindCounts, sortedLines, total, whyNot } from '@/lib/deckRules';
import { CostPips } from './CardTile';
import { SECTION_BUTTON, SECTION_LABEL } from '@/components/card-editor/editorStyles';
import { AuraRow } from './deckParts';

const STEP = 'w-8 h-8 lg:w-5.5 lg:h-5.5 flex items-center justify-center leading-none text-gray-300 hover:text-white bg-navy-800 hover:bg-navy-700 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default disabled:hover:bg-navy-800 disabled:hover:text-gray-300';
const LABEL = SECTION_LABEL;
const FIELD = 'w-full bg-navy-800 border border-navy-600 text-white rounded px-2 py-1 text-sm focus:outline-none focus:border-gold-400';

interface DeckListProps {
  data: CcData;
  deck: Deck;
  readOnly?: boolean;
  grouped?: boolean; 
  onName?: (name: string) => void;
  onAdd?: (card: CcCard, art: number) => void;
  onRemove?: (card: CcCard, art: number) => void;
  onZoom: (card: CcCard, art: number) => void;
  onRemoveTrinket?: (id: string) => void;
  onPickTrinket?: () => void;
}

export function DeckList({ data, deck, readOnly = false, grouped = false, onName, onAdd, onRemove, onZoom, onRemoveTrinket, onPickTrinket }: DeckListProps) {
  const lines = useMemo(() => sortedLines(deck, data.cards), [deck, data.cards]);
  const n = total(deck);
  const kinds = useMemo(() => kindCounts(deck, data.cards), [deck, data.cards]);
  const groups = useMemo(() => (grouped ? groupedLines(deck, data.cards) : [{ label: '', n: 0, lines }]), [grouped, deck, data.cards, lines]);
  const trinkets = deck.trinkets.flatMap((id) => data.trinkets.filter((t) => t.id === id));

  return (
    <div className="flex flex-col gap-4 font-sans">
      {!readOnly && (
        <label className="space-y-1 block">
          <span className="flex items-center gap-2">
            <AuraRow auras={aurasOf(deck, data.cards)} size="sm" />
            <span className={LABEL}>Deck name</span>
          </span>
          <input
            value={deck.name}
            maxLength={DECK_NAME_MAX}
            onChange={(e) => onName?.(e.target.value)}
            placeholder="Name your deck"
            className={FIELD}
          />
        </label>
      )}
      <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className={LABEL}>Cards</span>
        <span className="text-xs tabular-nums">
          <span className={n >= MIN_CARDS ? 'text-gold-100 font-bold' : 'text-white font-bold'}>{n}</span>
          <span className="text-gray-400"> / {MIN_CARDS} minimum</span>
        </span>
      </div>
      {!grouped && kinds.length > 0 && (
        <p className="m-0 text-[11px] text-gray-400 tabular-nums">
          {kinds.map((k, i) => (
            <span key={k.label}>
              {i > 0 && <span className="text-gray-600"> / </span>}
              <span className="text-body-text">{k.n}</span> {k.label}
            </span>
          ))}
        </p>
      )}

      {lines.length === 0 ? (
        <div className="border border-dashed border-gold-600 px-3 py-5 text-center text-gray-400 text-xs">
          {readOnly ? 'This deck has no cards.' : 'No cards yet. Add cards from the pool, or import a deck code.'}
        </div>
      ) : (
        groups.map((g) => (
        <div key={g.label}>
        {g.label && (
          <div className="mt-2 mb-0.5 flex items-baseline gap-1.5 text-[11px] uppercase tracking-wider">
            <span className="text-gold-400 font-semibold">{g.label}</span>
            <span className="text-gray-400 tabular-nums">{g.n}</span>
          </div>
        )}
        <ul className="list-none m-0 p-0 flex flex-col">
          {g.lines.map(({ card, art, count }) => (
            <li key={`${card.id}#${art}`} className="flex items-center gap-2 py-1 border-b border-navy-700 font-sans text-[13px]">
              <span className={`w-4 text-right tabular-nums shrink-0 ${count > 1 ? 'text-gold-100 font-bold' : 'text-gray-400'}`}>{count}</span>
              <button onClick={() => onZoom(card, art)} className="shrink-0 cursor-pointer" aria-label={`Look at ${card.name}`}>
                <img src={faceUrl(card.id, art)} alt="" loading="lazy" width={24} height={34} className="w-6 h-8.5 object-cover rounded-xs block bg-navy-990" />
              </button>
              <span className="min-w-0 flex-1 leading-tight line-clamp-2 text-body-text">
                {card.name}
                {art > 0 && <span className="text-gold-500 text-[11px]"> (alt {art})</span>}
              </span>
              <span className="shrink-0 text-xs">
                <CostPips card={card} />
              </span>
              {!readOnly && (
                <span className="shrink-0 flex border border-navy-600 rounded-sm overflow-hidden divide-x divide-navy-600">
                  <button className={STEP} onClick={() => onRemove?.(card, art)} aria-label={`Remove a ${card.name}`}>
                    &minus;
                  </button>
                  <button
                    className={STEP}
                    disabled={whyNot(deck, card, art) !== null}
                    title={whyNot(deck, card, art) ?? undefined}
                    onClick={() => onAdd?.(card, art)}
                    aria-label={`Add a ${card.name}`}
                  >
                    +
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
        </div>
        ))
      )}

      </div>

      <div className="space-y-2 pt-4 border-t border-navy-700">
      <div className="flex items-baseline justify-between gap-2">
        <span className={LABEL}>Trinkets</span>
        <span className="text-xs text-gray-400 tabular-nums">
          {deck.trinkets.length} / {MAX_TRINKETS}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {trinkets.map((t) => (
          <div key={t.id} className="flex items-center gap-1.5 bg-navy-800 border border-navy-600 rounded pl-1 pr-2 py-0.5 text-xs text-white" title={t.text}>
            {t.picture && <img src={trinketUrl(t.id)} alt="" width={36} height={36} className="w-9 h-9 object-contain" />}
            {t.name}
            {!readOnly && (
              <button onClick={() => onRemoveTrinket?.(t.id)} className="text-crimson-400 hover:text-crimson-300 cursor-pointer px-1" aria-label={`Remove ${t.name}`}>
                &times;
              </button>
            )}
          </div>
        ))}
        {trinkets.length === 0 && readOnly && <span className="text-gray-400 text-xs">None</span>}
        {!readOnly && deck.trinkets.length < MAX_TRINKETS && (
          <button onClick={onPickTrinket} className={`${SECTION_BUTTON} cursor-pointer`}>
            + Add Trinket
          </button>
        )}
      </div>
      </div>
    </div>
  );
}
