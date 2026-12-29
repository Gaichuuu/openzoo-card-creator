import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Deck } from '@/lib/deckCode';
import type { CcData } from '@/lib/cryptidClash';
import type { PublishedDeck } from '@/lib/deckRecord';
import { fitToRules } from '@/lib/deckRules';

export interface DeckOrigin {
  id: string;
  name: string;
}

interface DeckStore {
  deck: Deck;
  creator: string;
  editing: DeckOrigin | null;
  remixOf: DeckOrigin | null;
  notes: string[]; // what the last import changed
  setNotes: (notes: string[]) => void;
  detach: () => void;
  setDeck: (deck: Deck) => void;
  setCreator: (creator: string) => void;
  open: (deck: Deck, as: { editing?: DeckOrigin; remixOf?: DeckOrigin }, notes?: string[]) => void;
  reset: () => void;
}

export const EMPTY_DECK: Deck = { name: '', lines: [], trinkets: [] };

const STORE_KEY = 'openzoo-cc-deck';
try {
  localStorage.removeItem(STORE_KEY);
} catch {
  /* storage unavailable */
}

export const useDeckStore = create<DeckStore>()(
  persist(
    (set) => ({
      deck: EMPTY_DECK,
      creator: '',
      editing: null,
      remixOf: null,
      notes: [],
      setNotes: (notes) => set({ notes }),
      detach: () => set({ editing: null }),
      setDeck: (deck) => set({ deck }),
      setCreator: (creator) => set({ creator }),
      open: (deck, as, notes = []) => set({ deck, editing: as.editing ?? null, remixOf: as.remixOf ?? null, notes }),
      reset: () => set({ deck: EMPTY_DECK, editing: null, remixOf: null, notes: [] }),
    }),
    { name: STORE_KEY, version: 1, storage: createJSONStorage(() => sessionStorage) },
  ),
);

export function openPublishedDeck(published: PublishedDeck, cards: Deck, data: CcData, as: 'edit' | 'copy'): void {
  const fit = fitToRules({ ...cards, name: published.name }, data.cards, data.trinkets.map((t) => t.id));
  const origin = { id: published.id, name: published.name };
  useDeckStore.getState().open(fit.deck, as === 'edit' ? { editing: origin } : { remixOf: origin }, fit.notes);
}
