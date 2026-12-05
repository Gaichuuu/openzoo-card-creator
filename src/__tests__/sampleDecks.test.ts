import { describe, it, expect } from 'vitest';
import { SAMPLE_DECKS } from '@/lib/sampleDecks';
import { readDeckCode, type CodeTable } from '@/lib/deckCode';
import { aurasOf, problem, total } from '@/lib/deckRules';
import type { CcCard } from '@/lib/cryptidClash';
import tableFile from '../../public/cryptid-clash/deck_code_table.json';
import cardsFile from '../../public/cryptid-clash/cards.json';
import fixtureFile from './fixtures/deck-codes.json';

describe('the sample decks (development only)', () => {
  it('each is a whole, legal 40-card deck with one Trinket, and its record says what its code holds', () => {
    expect(SAMPLE_DECKS).toHaveLength(8);
    for (const d of SAMPLE_DECKS) {
      const read = readDeckCode(d.code, tableFile as CodeTable);
      expect('deck' in read, d.name).toBe(true);
      if (!('deck' in read)) continue;
      expect(total(read.deck), d.name).toBe(40);
      expect(d.cardCount).toBe(40);
      expect(read.deck.trinkets, d.name).toHaveLength(1);
      expect(problem(read.deck, cardsFile.cards as unknown as CcCard[]), d.name).toBeNull();
      expect(d.auras, d.name).toEqual(aurasOf(read.deck, cardsFile.cards as unknown as CcCard[]));
    }
  });

  it('the Flame one holds the game\'s own Flame starter', () => {
    const flame = SAMPLE_DECKS.find((d) => d.id === 'sample-flame')!;
    expect(flame.code).toBe(fixtureFile.cases[0].code);
  });
});
