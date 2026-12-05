import { auraIcon, auraLabel, faceUrl, type CcCard } from '@/lib/cryptidClash';
import type { PublishedDeck } from '@/lib/deckRecord';
import { isMeaningfullyUpdated } from '@/lib/publishUtils';
import { formatDay } from './deckUi';

const AURA_SIZE = { sm: 'w-4.5 h-4.5', md: 'w-5 h-5' } as const;
const AURA_PX = { sm: 18, md: 20 } as const;

export function AuraRow({ auras, size = 'md' }: { auras: string[]; size?: keyof typeof AURA_SIZE }) {
  if (auras.length === 0) return null;
  return (
    <span className={`inline-flex shrink-0 gap-1 ${size === 'md' ? 'pt-px' : ''}`}>
      {auras.map((a) => (
        <img key={a} src={auraIcon(a)} alt={auraLabel(a)} title={auraLabel(a)} width={AURA_PX[size]} height={AURA_PX[size]} className={`${AURA_SIZE[size]} object-contain`} />
      ))}
    </span>
  );
}

export function CardThumb({ card, art, count, className = '' }: { card: CcCard; art: number; count: number; className?: string }) {
  return (
    <span className={`relative block ${className}`}>
      <img src={faceUrl(card.id, art)} alt={card.name} loading="lazy" decoding="async" width={40} height={56} className="block w-full h-auto rounded-[3px] bg-navy-990" />
      <span className="absolute -bottom-1 -right-1 min-w-5 h-5 px-1 flex items-center justify-center rounded-full bg-navy-950 border border-gold-500 font-sans text-[11px] font-bold leading-none tabular-nums text-gold-100 shadow-[0_1px_3px_rgba(0,0,0,.6)]">
        {count}
      </span>
    </span>
  );
}

export function CreatedLine({ deck, className = '' }: { deck: PublishedDeck; className?: string }) {
  return (
    <span className={`text-sm text-gray-400 leading-normal ${className}`}>
      {deck.creator ? (
        <>
          Created by <span className="text-white font-semibold">{deck.creator}</span> on{' '}
        </>
      ) : (
        'Created on '
      )}
      {formatDay(deck.createdAt)}
      {isMeaningfullyUpdated(deck.createdAt, deck.updatedAt) && <> · updated {formatDay(deck.updatedAt)}</>}
    </span>
  );
}
