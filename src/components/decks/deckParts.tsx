import { auraIcon, auraLabel } from '@/lib/cryptidClash';
import type { PublishedDeck } from '@/lib/deckRecord';
import { formatDay } from './deckUi';

const AURA_SIZE = { sm: 'w-4.5 h-4.5', md: 'w-5 h-5', lg: 'w-7.5 h-7.5' } as const;
const AURA_PX = { sm: 18, md: 20, lg: 30 } as const;

export function AuraRow({ auras, size = 'md' }: { auras: string[]; size?: keyof typeof AURA_SIZE }) {
  if (auras.length === 0) return null;
  return (
    <span className={`inline-flex shrink-0 ${size === 'lg' ? 'gap-1.5' : 'gap-1'} ${size === 'md' ? 'pt-px' : ''}`}>
      {auras.map((a) => (
        <img key={a} src={auraIcon(a)} alt={auraLabel(a)} title={auraLabel(a)} width={AURA_PX[size]} height={AURA_PX[size]} className={`${AURA_SIZE[size]} object-contain`} />
      ))}
    </span>
  );
}

export function DeckMetaLine({ deck }: { deck: PublishedDeck }) {
  return (
    <span className="text-gray-400 text-[15px]">
      by {deck.creator || 'Anonymous'} · {deck.cardCount} cards · {formatDay(deck.createdAt)}
    </span>
  );
}
