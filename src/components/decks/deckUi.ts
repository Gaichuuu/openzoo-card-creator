import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Deck } from '@/lib/deckCode';
import { openPublishedDeck } from './useDeckStore';
import type { CcData } from '@/lib/cryptidClash';
import { readDeckCode } from '@/lib/deckCode';
import type { PublishedDeck } from '@/lib/deckRecord';

export const ACTION = 'btn-tertiary font-title uppercase text-[11px] tracking-[.07em] px-3 py-2';

export function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export interface Flash {
  text: string;
  bad: boolean;
}

export function useFlash(): [Flash | null, (text: string, bad?: boolean) => void] {
  const [flash, setFlash] = useState<Flash | null>(null);
  const timer = useRef(0);
  const say = useCallback((text: string, bad = false) => {
    setFlash({ text, bad });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlash(null), bad ? 5000 : 2200);
  }, []);
  return [flash, say];
}

export function useDecodedDeck(deck: PublishedDeck | null | undefined, data: CcData | null): ReturnType<typeof readDeckCode> | null {
  return useMemo(() => (deck && data ? readDeckCode(deck.code, data.table) : null), [deck, data]);
}

export function useOpenInBuilder(deck: PublishedDeck | null | undefined, cards: Deck | null, data: CcData | null): ((as: 'edit' | 'copy') => void) | null {
  const navigate = useNavigate();
  if (!deck || !cards || !data) return null;
  return (as) => {
    openPublishedDeck(deck, cards, data, as);
    navigate('/decks/build');
  };
}
