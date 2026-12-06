import { auraIcon, auraLabel, faceUrl, type CcCard } from '@/lib/cryptidClash';
import type { PublishedDeck } from '@/lib/deckRecord';
import { isMeaningfullyUpdated } from '@/lib/publishUtils';
import { formatDay } from './deckUi';
import { TAB_IDLE } from './DecksShell';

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

export const DECK_HEADING = 'm-0 font-title font-normal text-xs uppercase tracking-[.14em] text-gold-400';

const PANEL_TAB = 'inline-flex items-center h-8 font-title font-normal text-[11px] tracking-[.07em] uppercase px-3.5 cursor-pointer';

const FOLDER_TAB = 'inline-flex items-center h-9 px-4 font-title font-normal text-[11px] tracking-[.07em] uppercase cursor-pointer border border-b-0 transition-colors';

export function PanelTabs<T extends string>({
  tabs, value, onChange, label, className = 'flex', variant = 'chips',
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
  variant?: 'chips' | 'folder';
}) {
  const folder = variant === 'folder';
  return (
    <div className={className} role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={
            folder
              ? `${FOLDER_TAB} ${value === t.id ? 'relative z-1 bg-navy-900 border-gold-500 text-gold-100' : 'border-transparent text-gray-400 hover:text-white'}`
              : `${PANEL_TAB} ${i > 0 ? '-ml-px' : ''} ${value === t.id ? 'chip-selected relative z-1' : TAB_IDLE}`
          }
        >
          {t.label}
          {t.count !== undefined && <span className={`ml-1.5 tabular-nums ${folder && value !== t.id ? 'text-gray-500' : ''}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
