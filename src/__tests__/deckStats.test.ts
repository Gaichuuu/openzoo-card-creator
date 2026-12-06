import { describe, it, expect } from 'vitest';
import cardsFile from '../../public/cryptid-clash/cards.json';
import tableFile from '../../public/cryptid-clash/deck_code_table.json';
import fixture from './fixtures/deck-stats.json';
import type { CcCard } from '@/lib/cryptidClash';
import { readDeckCode, type CodeTable, type Deck } from '@/lib/deckCode';
import { cardAura, deckStats, drawChance, oddsByTurn, seenBy, unmetAuras, CURVE_TOP, OPENING_HAND } from '@/lib/deckStats';

const cards = (cardsFile as unknown as { cards: CcCard[] }).cards;
const card = (id: string) => cards.find((c) => c.id === id)!;
const deck = (lines: [string, number, number?][]): Deck => ({ name: 'T', lines: lines.map(([c, count, art = 0]) => ({ card: c, art, count })), trinkets: [] });

describe('deck stats', () => {
  it('T.1 counts copies, every art together, and leaves Auras out of the cost', () => {
    const twoArts = cards.find((c) => c.type === 'beastie' && c.arts.length > 1)!;
    const s = deckStats(deck([['flame-aura', 12], [twoArts.id, 1, 0], [twoArts.id, 2, twoArts.arts[1]], ['headless-coal-miner', 1]]), cards);
    expect([s.cards, s.auras, s.spells, s.beasties]).toEqual([16, 12, 4, 4]);
    expect(s.avgCost).toBe(Math.round(((3 * twoArts.total_cost + card('headless-coal-miner').total_cost) / 4) * 100) / 100);
    expect(s.curve.reduce((n, b) => n + b.n, 0)).toBe(4);
    expect(s.types.map((t) => t.type)).toEqual(['beastie', 'aura']);
  });

  it('T.1b a Terra card counts as a Spell but stays off the curve, the average cost and the card auras', () => {
    const terra = cards.find((c) => c.type === 'terra')!;
    const s = deckStats(deck([[terra.id, 2], ['headless-coal-miner', 1]]), cards);
    expect([s.spells, s.avgCost]).toEqual([3, card('headless-coal-miner').total_cost]);
    expect(s.curve.reduce((n, b) => n + b.n, 0)).toBe(1);
    expect(s.cardAuras.reduce((n, a) => n + a.n, 0)).toBe(1);
    expect(s.types.map((t) => t.type)).toEqual(['beastie', 'terra']);
  });

  it('T.2 the curve has a bucket per cost and one for the top cost or more', () => {
    const pricey = cards.find((c) => c.type !== 'aura' && c.total_cost >= CURVE_TOP)!;
    const s = deckStats(deck([[pricey.id, 1]]), cards);
    expect(s.curve).toHaveLength(CURVE_TOP + 1);
    expect(s.curve[CURVE_TOP].n).toBe(1);
    expect(s.curve[CURVE_TOP].byAura).toEqual({ [cardAura(pricey)]: 1 });
  });

  it('T.3 a card\'s aura is its one cost type, neutral without one, multi with several', () => {
    expect(cardAura(card('headless-coal-miner'))).toBe(card('headless-coal-miner').cost.find((c) => c.aura !== 'neutral' && c.value > 0)?.aura ?? 'neutral');
    const free = cards.find((c) => c.type !== 'aura' && c.cost.every((x) => x.aura === 'neutral' || x.value === 0))!;
    expect(cardAura(free)).toBe('neutral');
    const multi = cards.find((c) => new Set(c.cost.filter((x) => x.value > 0 && x.aura !== 'neutral').map((x) => x.aura)).size > 1);
    if (multi) expect(cardAura(multi)).toBe('multi');
  });

  it('T.4 demand counts cost symbols, supply Aura cards; a Special Aura pays any type', () => {
    const flamer = cards.find((c) => c.type === 'beastie' && c.cost.length === 1 && c.cost[0].aura === 'flame' && c.cost[0].value > 0)!;
    const s = deckStats(deck([[flamer.id, 2], ['water-aura', 3]]), cards);
    expect(s.balance).toEqual([
      { aura: 'flame', demand: 2 * flamer.cost[0].value, supply: 0 },
      { aura: 'water', demand: 0, supply: 3 },
    ]);
    expect(unmetAuras(s)).toEqual(['flame']);
    const covered = deckStats(deck([[flamer.id, 2], ['prism-aura', 1]]), cards);
    expect(covered.anySupply).toBe(1);
    expect(unmetAuras(covered)).toEqual([]);
  });

  it('T.5 rarity keeps every tier; traits count copies, most first', () => {
    const s = deckStats(deck([['headless-coal-miner', 2]]), cards);
    expect(s.rarity.map((r) => r.rarity)).toEqual(['bronze', 'silver', 'gold', 'platinum']);
    expect(s.rarity.reduce((n, r) => n + r.n, 0)).toBe(2);
    for (const t of card('headless-coal-miner').traits) expect(s.traits.find((x) => x.trait === t)?.n).toBe(2);
    expect(deckStats(deck([]), cards)).toMatchObject({ cards: 0, avgCost: 0, avgAttack: 0, balance: [], traits: [] });
  });
});

describe('draw odds', () => {
  it('O.1 hypergeometric "at least", checked by hand', () => {
    expect(drawChance(40, 12, 7)).toBeCloseTo(1 - 1184040 / 18643560, 12);
    expect(drawChance(40, 0, 7)).toBe(0);
    expect(drawChance(40, 12, 0)).toBe(0);
    expect(drawChance(40, 12, 7, 0)).toBe(1);
    expect(drawChance(10, 3, 20)).toBe(1);
  });

  it('O.2 the opening hand is 7 and every turn draws one, the first included', () => {
    expect([OPENING_HAND, seenBy(0), seenBy(3)]).toEqual([7, 7, 10]);
    const odds = oddsByTurn(40, 12);
    expect(odds[0]).toBe(drawChance(40, 12, 7));
    for (let i = 1; i < odds.length; i++) expect(odds[i]).toBeGreaterThan(odds[i - 1]);
  });
});

describe('the fixture shared with the game (deck-stats.json)', () => {
  const table = tableFile as unknown as CodeTable;
  it('F.1 every deck gives the stats the fixture holds', () => {
    for (const d of fixture.decks) {
      const read = readDeckCode(d.code, table);
      if (!('deck' in read)) throw new Error(d.name);
      const stats = deckStats(read.deck, cards);
      expect(stats, d.name).toEqual(d.stats);
      expect(unmetAuras(stats), d.name).toEqual(d.unmet);
    }
  });

  it('F.2 every odds case matches', () => {
    for (const o of fixture.odds) oddsByTurn(o.size, o.hits, o.atLeast).forEach((p, i) => expect(p).toBeCloseTo(o.byTurn[i], 9));
    for (const c of fixture.chances) expect(drawChance(c.size, c.hits, c.seen, c.atLeast)).toBeCloseTo(c.chance, 9);
  });
});
