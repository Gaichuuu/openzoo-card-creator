import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { auraIcon, auraLabel, faceUrl, terraIcon, traitIcon, typeLine, type CcCard } from '@/lib/cryptidClash';
import { splitClauses, textParts, type ClausePart } from '@/lib/cardText';
import { copiesText } from '@/lib/deckRules';

const STEP = 'w-7 h-7 sm:w-8 sm:h-8 md:w-7 md:h-7 flex items-center justify-center text-base leading-none rounded-full cursor-pointer disabled:opacity-35 disabled:cursor-default';

export function CostPips({ card }: { card: CcCard }) {
  if (card.cost.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5 font-sans tabular-nums">
      {card.cost.map((c) => (
        <span key={c.aura} className="inline-flex items-center gap-0.5 text-gray-200">
          {c.value}
          <img src={auraIcon(c.aura)} alt={auraLabel(c.aura)} width={14} height={14} className="w-3.5 h-3.5 object-contain" />
        </span>
      ))}
    </span>
  );
}

function Words({ text }: { text: string }) {
  return (
    <>
      {textParts(text).map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <img key={i} src={part.src} alt={part.label} title={part.label} width={18} height={18} className="inline-block w-[1.15em] h-[1.15em] object-contain align-[-0.2em] mx-px" />
        ),
      )}
    </>
  );
}

function Rule({ part }: { part: Exclude<ClausePart, { kind: 'bonus' }> }) {
  if (part.kind === 'plain')
    return (
      <p className="m-0">
        <Words text={part.text} />
      </p>
    );
  return (
    <p className="m-0">
      <span className="text-white font-bold">{part.label}</span>
      {part.damage !== null && <span className="text-gold-300 font-bold tabular-nums"> {part.damage} DMG</span>}
      {part.rest && (
        <span>
          {part.damage !== null ? ' · ' : ': '}
          <Words text={part.rest} />
        </span>
      )}
    </p>
  );
}

export function CardRules({ card, named = false, typed = true }: { card: CcCard; named?: boolean; typed?: boolean }) {
  const { bonuses, rules } = useMemo(() => splitClauses(card.text), [card.text]);
  const row = 'flex items-center gap-x-2.5 gap-y-0.5 flex-wrap';
  const icon = 'w-5.5 h-5.5 object-contain';
  return (
    <div>
      {typed && <p className="m-0 mb-1 font-sans text-[13px] text-gray-300">{typeLine(card)}</p>}
      {(card.traits.length > 0 || bonuses.length > 0) && (
        <div className="mb-1.5 flex flex-col gap-1 font-sans text-[13px] tabular-nums">
          {card.traits.length > 0 && (
            <div className={row}>
              {card.traits.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 text-keyword" title={t}>
                  <img src={traitIcon(t)} alt={t} width={24} height={24} className={icon} />
                  {named && t}
                </span>
              ))}
            </div>
          )}
          {bonuses.length > 0 && (
            <div className={row}>
              {bonuses.map((b, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-gray-400" title={`${b.terra} ${b.bonus}`}>
                  <img src={terraIcon(b.terra)} alt={b.terra} width={24} height={24} className={icon} />
                  {named && b.terra}
                  <span className="text-gold-300 font-semibold">{b.bonus}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1 leading-tight text-gray-300">
        {rules.map((part, i) => (
          <Rule key={i} part={part} />
        ))}
      </div>
    </div>
  );
}

export function CardStepper({ card, art, count, total, whyNot, onAdd, onRemove }: Pick<CardTileProps, 'card' | 'art' | 'count' | 'total' | 'whyNot' | 'onAdd' | 'onRemove'>) {
  const text = copiesText(count, total, card.limit);
  return (
    <div className="inline-flex items-center gap-0.5 p-0.5 sm:gap-1 sm:p-1 rounded-full bg-navy-950/85 border border-navy-600 font-sans whitespace-nowrap">
      <button className={`${STEP} chip-idle`} disabled={count === 0} onClick={() => onRemove(card, art)} aria-label={`Remove a ${card.name}`}>
        &minus;
      </button>
      <span
        className={`min-w-6 px-0.5 text-center text-[13px] sm:text-sm tabular-nums ${count > 0 ? 'text-gold-100 font-bold' : 'text-gray-300'}`}
        aria-label={`${count} of this art in the deck${total !== count ? `, ${total} of the card` : ''}${card.limit > 0 ? `, limit ${card.limit}` : ''}`}
      >
        {text.own}
        <span className="font-normal text-gray-400">{text.rest}</span>
      </span>
      <button className={`${STEP} chip-selected`} disabled={whyNot !== null} title={whyNot ?? undefined} onClick={() => onAdd(card, art)} aria-label={`Add a ${card.name}`}>
        +
      </button>
    </div>
  );
}

interface CardTileProps {
  card: CcCard;
  art: number;
  count: number; // copies of this art in the deck
  total: number; // copies of the card in the deck, every art together
  whyNot: string | null; // why another copy cannot be added
  onAdd: (card: CcCard, art: number) => void;
  onRemove: (card: CcCard, art: number) => void;
  onZoom: (card: CcCard, art: number) => void;
  onHover: (card: CcCard | null, art: number, at: DOMRect | null) => void;
}

export const CardTile = memo(function CardTile({ card, art, count, total, whyNot, onAdd, onRemove, onZoom, onHover }: CardTileProps) {
  return (
    <article
      className="relative aspect-5/7 rounded-[7px]"
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(card, art, e.currentTarget.getBoundingClientRect())}
      onPointerLeave={() => onHover(null, art, null)}
    >
      <h3 className="sr-only">{card.name}</h3>
      <button
        onClick={() => onZoom(card, art)}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover(card, art, e.currentTarget.getBoundingClientRect())}
        onBlur={() => onHover(null, art, null)}
        className="block w-full h-full cursor-pointer"
        aria-label={`${card.name}: the whole card`}
      >
        <img src={faceUrl(card.id, art)} alt="" loading="lazy" decoding="async" width={240} height={336} className="h-full w-full object-contain rounded-[7px] block bg-navy-990" />
      </button>
      {art > 0 && (
        <span className="absolute left-1.5 sm:left-1/2 sm:-translate-x-1/2 bottom-1.5 font-sans text-[11px] uppercase tracking-wider text-gold-100 bg-navy-950/85 border border-gold-600 px-1.5 leading-4 whitespace-nowrap pointer-events-none">
          Alt art {art}
        </span>
      )}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <CardStepper card={card} art={art} count={count} total={total} whyNot={whyNot} onAdd={onAdd} onRemove={onRemove} />
      </div>
    </article>
  );
});

const BOX_W = 320;

export function CardHoverBox({ card, at }: { card: CcCard; at: DOMRect }) {
  const box = useRef<HTMLDivElement>(null);
  const left = at.right + 10 + BOX_W <= window.innerWidth - 8 ? at.right + 10 : Math.max(8, at.left - 10 - BOX_W);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const top = Math.min(Math.max(8, at.top), Math.max(8, window.innerHeight - el.offsetHeight - 8));
    el.style.top = `${top}px`;
    el.style.visibility = 'visible';
  }, [card, at]);
  return (
    <div
      ref={box}
      role="tooltip"
      style={{ left, top: at.top, width: BOX_W, visibility: 'hidden' }}
      className="fixed z-20 pointer-events-none bg-panel-v border border-gold-600 p-3 font-body text-[15px] shadow-[0_3px_0_var(--color-navy-990)]"
    >
      <CardRules card={card} />
    </div>
  );
}
