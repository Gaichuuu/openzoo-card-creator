import { describe, expect, it } from 'vitest';
import { NO_FILTER, filterCards, setsOf, type CcCard } from '@/lib/cryptidClash';

const card = (id: string, set: string): CcCard =>
  ({ id, name: id, set, type: 'beastie', kind: 0, auras: [], terras: [], traits: [], text: [], total_cost: 0, rarity_rank: 0, arts: [0] }) as unknown as CcCard;
const cards = [card('a', 'NF'), card('b', 'CN'), card('c', ''), card('d', 'Native'), card('e', 'CN')];

describe('the SET filter', () => {
  it('S.1 lists the sets the cards have, in the game\'s order, never the empty one', () => {
    expect(setsOf(cards)).toEqual(['CN', 'NF', 'Native']);
  });
  it('S.2 shows a set\'s cards only; none chosen shows every card', () => {
    expect(filterCards(cards, { ...NO_FILTER, set: 'CN' }).map((c) => c.id)).toEqual(['b', 'e']);
    expect(filterCards(cards, NO_FILTER)).toHaveLength(5);
    expect(NO_FILTER.set).toBe('');
  });
  it('S.3 a card exported before the filter (no set field) is in no set', () => {
    const old = { ...card('x', ''), set: undefined } as unknown as CcCard;
    expect(filterCards([old], { ...NO_FILTER, set: 'CN' })).toHaveLength(0);
    expect(setsOf([old])).toEqual([]);
  });
});
