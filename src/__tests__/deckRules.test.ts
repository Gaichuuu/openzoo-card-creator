import { describe, it, expect } from 'vitest';
import cardsFile from '../../public/cryptid-clash/cards.json';
import { typeLine, type CcCard } from '@/lib/cryptidClash';
import { addCard, cardsProblem, addTrinket, aurasOf, copiesText, fitToRules, groupedLines, kindCounts, trinketsOf, sortedLines, countOf, limitOf, problem, removeCard, total, whyNot, whyNotTrinket, MAX_CARDS, MAX_TRINKETS, MIN_CARDS } from '@/lib/deckRules';
import type { Deck } from '@/lib/deckCode';

const data = cardsFile as unknown as { cards: CcCard[] };
const card = (id: string) => data.cards.find((c) => c.id === id)!;
const empty = (): Deck => ({ name: 'Test', lines: [], trinkets: [] });
const limited = data.cards.find((c) => c.limit === 3)!;
const twoArts = data.cards.find((c) => c.limit === 2 && c.arts.length > 1)!;

describe('deck rules', () => {
  it('R.1 a copy over the Spellbook Limit is refused with the game\'s reason', () => {
    let deck = empty();
    for (let i = 0; i < 3; i++) {
      expect(whyNot(deck, limited, 0)).toBeNull();
      deck = addCard(deck, limited, 0);
    }
    expect(countOf(deck, limited.id)).toBe(3);
    expect(whyNot(deck, limited, 0)).toBe('Limit 3 per deck');
    expect(addCard(deck, limited, 0)).toBe(deck);
  });

  it('R.2 both arts of a card count toward one limit', () => {
    expect(twoArts, 'a card with a limit of 2 and an alternate art').toBeTruthy();
    let deck = addCard(empty(), twoArts, 0);
    deck = addCard(deck, twoArts, twoArts.arts[1]);
    expect(deck.lines).toHaveLength(2);
    expect(whyNot(deck, twoArts, 0)).toBe('Limit 2 per deck');
    expect(whyNot(deck, twoArts, twoArts.arts[1])).toBe('Limit 2 per deck');
    expect(whyNot(empty(), twoArts, 99)).toBe('No such art');
  });

  it('R.3 a card with no Spellbook Limit can be added past any number', () => {
    const aura = card('flame-aura');
    expect(limitOf(aura)).toBe(Infinity);
    let deck = empty();
    for (let i = 0; i < 30; i++) deck = addCard(deck, aura, 0);
    expect(countOf(deck, 'flame-aura')).toBe(30);
    expect(deck.lines).toHaveLength(1);
  });

  it('R.4 39 cards is a problem, 40 is not; a deck needs a name', () => {
    const aura = card('flame-aura');
    let deck = empty();
    for (let i = 0; i < MIN_CARDS - 1; i++) deck = addCard(deck, aura, 0);
    expect(total(deck)).toBe(39);
    expect(problem(deck)).toBe('Add 1 more card (40 minimum)');
    deck = addCard(deck, aura, 0);
    expect(problem(deck)).toBeNull();
    expect(problem({ ...deck, name: '  ' })).toBe('Name the deck');
    expect(cardsProblem({ ...deck, name: '  ' })).toBeNull();
    expect(problem(empty())).toBe('Add 40 more cards (40 minimum)');
  });

  it('R.5 a fifth Trinket is refused, and one already in the deck', () => {
    const ids = ['acorn', 'banana', 'balloon', 'airplane', 'lightbulb'];
    let deck = empty();
    for (const id of ids.slice(0, MAX_TRINKETS)) {
      expect(whyNotTrinket(deck, id)).toBeNull();
      deck = addTrinket(deck, id);
    }
    expect(whyNotTrinket(deck, ids[4])).toBe('At most 4 Trinkets');
    expect(whyNotTrinket(deck, ids[0])).toBe('Already in the deck');
    expect(addTrinket(deck, ids[4])).toBe(deck);
  });

  it('R.6 removing the last copy removes the line', () => {
    let deck = addCard(addCard(empty(), limited, 0), limited, 0);
    deck = removeCard(deck, limited.id, 0);
    expect(countOf(deck, limited.id)).toBe(1);
    deck = removeCard(deck, limited.id, 0);
    expect(deck.lines).toHaveLength(0);
  });

  it('R.8 a deck from a code is cut to the rules, and says what was cut', () => {
    const deck: Deck = {
      name: 'Over',
      lines: [
        { card: limited.id, art: 0, count: 5 },
        { card: twoArts.id, art: 0, count: 2 },
        { card: twoArts.id, art: twoArts.arts[1], count: 1 },
        { card: 'flame-aura', art: 77, count: 3 },
        { card: 'flame-aura', art: 0, count: 2 },
      ],
      trinkets: ['acorn', 'banana', 'balloon', 'airplane', 'lightbulb', 'no-such-trinket'],
    };
    const fit = fitToRules(deck, data.cards, ['acorn', 'banana', 'balloon', 'airplane', 'lightbulb']);
    expect(countOf(fit.deck, limited.id)).toBe(3);
    expect(countOf(fit.deck, twoArts.id)).toBe(2);
    expect(countOf(fit.deck, 'flame-aura', 0)).toBe(5);
    expect(fit.deck.lines.filter((l) => l.card === 'flame-aura')).toHaveLength(1);
    expect(fit.deck.trinkets).toEqual(['acorn', 'banana', 'balloon', 'airplane']);
    expect(fit.notes).toEqual([
      `${limited.name}: 5 copies cut to its limit of 3`,
      `${twoArts.name}: 3 copies cut to its limit of 2`,
      'Flame Aura: an art this site does not have, shown in its standard art',
      'Trinkets cut to 4',
      '1 Trinket this site does not know was left out',
    ]);
    const clean = fitToRules({ name: 'Fine', lines: [{ card: limited.id, art: 0, count: 2 }], trinkets: ['acorn'] }, data.cards, ['acorn']);
    expect(clean.notes).toEqual([]);
    expect(clean.deck.lines).toEqual([{ card: limited.id, art: 0, count: 2 }]);
  });

  it('R.9 a card or a Trinket this site does not know is left out with a line saying so', () => {
    const fit = fitToRules({ name: 'X', lines: [{ card: 'no-such-card', art: 0, count: 3 }, { card: limited.id, art: 0, count: 1 }], trinkets: ['acorn', 'mystery'] }, data.cards, ['acorn']);
    expect(fit.deck.lines).toEqual([{ card: limited.id, art: 0, count: 1 }]);
    expect(fit.deck.trinkets).toEqual(['acorn']);
    expect(fit.notes).toEqual(['3 cards this site does not know were left out', '1 Trinket this site does not know was left out']);
  });

  it('R.10 a card\'s type line is its type and its Tribe, as printed', () => {
    expect(typeLine(card('squonk'))).toBe('Beastie Fearsome Critter');
    expect(typeLine(card('fireball'))).toBe('Spell');
    expect(typeLine(card('anti-potion-potion'))).toBe('Potion');
    expect(typeLine(card('flame-aura'))).toBe('Aura');
  });

  it('R.11 a deck\'s types: every Aura type it has a card of that costs 1 or more; never Neutral; most copies first', () => {
    const line = (id: string, count: number) => ({ card: id, art: 0, count });
    const deck: Deck = { name: 'T', lines: [line('squonk', 1), line('fireball', 3), line('bookmark', 2), line('flame-aura', 10), line('frost-aura', 10)], trinkets: [] };
    expect(card('bookmark').auras).toEqual(['neutral']);
    expect(card('fireball').total_cost).toBeGreaterThanOrEqual(1);
    expect(aurasOf(deck, data.cards)).toEqual(['flame', 'forest']);
    expect(aurasOf({ name: 'T', lines: [line('bookmark', 4), line('frost-aura', 20)], trinkets: [] }, data.cards)).toEqual([]);
    expect(aurasOf(empty(), data.cards)).toEqual([]);
    // A type a card is of but does not cost makes no deck type: Fur-Bearing Trout is Frost and Water, and costs 1 Frost.
    expect(card('fur-bearing-trout').auras).toEqual(['frost', 'water']);
    expect(aurasOf({ name: 'T', lines: [line('fur-bearing-trout', 4)], trinkets: [] }, data.cards)).toEqual(['frost']);
    expect(aurasOf({ name: 'T', lines: [line('splinter-cat', 1)], trinkets: [] }, data.cards)).toEqual(['forest', 'lightning']);
  });

  it('R.12 a deck\'s list goes by cost, 0 first, then by name; Terra, then Aura, are at the end; a card that costs nothing shows its 0', () => {
    const line = (id: string) => ({ card: id, art: 0, count: 1 });
    const deck: Deck = { name: 'T', lines: ['flame-aura', 'desert', 'headless-coal-miner', 'fireball', 'toxic-water', 'explosive-rabbit', 'griddlegreaser-pete'].map(line), trinkets: [] };
    expect(sortedLines(deck, data.cards).map((l) => l.card.id)).toEqual(['toxic-water', 'explosive-rabbit', 'fireball', 'griddlegreaser-pete', 'headless-coal-miner', 'desert', 'flame-aura']);
    expect(card('toxic-water').cost).toEqual([{ aura: card('toxic-water').auras[0], value: 0 }]);
    expect(card('flame-aura').cost).toEqual([]);
    expect(card('desert').cost).toEqual([]);
  });

  it('R.13 a deck\'s cards counted by type, in the game\'s order of types, with no line for a type it has none of', () => {
    const deck: Deck = { name: 'T', lines: [{ card: 'flame-aura', art: 0, count: 12 }, { card: 'fireball', art: 0, count: 5 }, { card: 'explosive-rabbit', art: 0, count: 5 }, { card: 'headless-coal-miner', art: 0, count: 2 }, { card: 'desert', art: 0, count: 1 }, { card: 'gone-from-the-game', art: 0, count: 3 }], trinkets: [] };
    expect(kindCounts(deck, data.cards)).toEqual([{ label: 'Beasties', n: 7 }, { label: 'Spells', n: 5 }, { label: 'Terra', n: 1 }, { label: 'Aura', n: 12 }]);
    expect(kindCounts(empty(), data.cards)).toEqual([]);
    expect(kindCounts({ name: 'One', lines: [{ card: 'headless-coal-miner', art: 0, count: 1 }], trinkets: [] }, data.cards)).toEqual([{ label: 'Beastie', n: 1 }]);
  });

  it('R.13b the deck details group the lines by type, in the game\'s order, each in the list\'s own order', () => {
    const deck: Deck = { name: 'T', lines: [{ card: 'flame-aura', art: 0, count: 12 }, { card: 'fireball', art: 0, count: 5 }, { card: 'explosive-rabbit', art: 0, count: 5 }, { card: 'headless-coal-miner', art: 0, count: 2 }, { card: 'desert', art: 0, count: 1 }], trinkets: [] };
    const groups = groupedLines(deck, data.cards);
    expect(groupedLines({ name: 'One', lines: [{ card: 'headless-coal-miner', art: 0, count: 1 }], trinkets: [] }, data.cards)[0].label).toBe('Beasties');
    expect(groups.map((g) => [g.label, g.n])).toEqual([['Beasties', 7], ['Spells', 5], ['Terra', 1], ['Aura', 12]]);
    expect(groups.flatMap((g) => g.lines.map((l) => l.card.type))).toEqual(['beastie', 'beastie', 'spell', 'terra', 'aura']);
    expect(groupedLines(empty(), data.cards)).toEqual([]);
  });

  it('R.13c a deck\'s Trinkets in its order, without ones the game no longer has', () => {
    const all = [{ id: 'a', number: 1, name: 'A', text: '', picture: true }, { id: 'b', number: 2, name: 'B', text: '', picture: false }];
    expect(trinketsOf({ name: 'T', lines: [], trinkets: ['b', 'gone', 'a'] }, all).map((t) => t.id)).toEqual(['b', 'a']);
  });

  it('R.14 a tile\'s count: this art\'s copies out of the limit; when other arts of the card hold copies, the card\'s total out of the limit beside it', () => {
    expect(copiesText(0, 0, 2)).toEqual({ own: '0', rest: '/2' });
    expect(copiesText(2, 2, 2)).toEqual({ own: '2', rest: '/2' });
    // Bookmark full in its first art: its other arts hold none, and say the card is at 2 of 2.
    expect(copiesText(0, 2, 2)).toEqual({ own: '0', rest: ' · 2/2' });
    expect(copiesText(1, 2, 3)).toEqual({ own: '1', rest: ' · 2/3' });
    // No limit (an Aura Page): no "out of".
    expect(copiesText(3, 3, 0)).toEqual({ own: '3', rest: '' });
    expect(copiesText(3, 12, 0)).toEqual({ own: '3', rest: ' · 12' });
  });

  it('R.7 a deck over a limit (an imported one) says so', () => {
    const deck: Deck = { name: 'Over', lines: [{ card: limited.id, art: 0, count: 5 }, { card: 'flame-aura', art: 0, count: 40 }], trinkets: [] };
    expect(problem(deck, data.cards)).toBe(`${limited.name}: limit 3 per deck`);
  });
  it('R.15 New Beginnings and New Year\'s New Beginnings are never in one deck, as in the game', () => {
    const nb = card('new-beginnings');
    const ny = card('new-years-new-beginnings');
    const why = 'New Year\'s New Beginnings and New Beginnings cannot be in one deck';
    let deck = addCard(empty(), nb, 0);
    expect(whyNot(deck, ny, 0)).toBe(why);
    expect(addCard(deck, ny, 0)).toBe(deck);
    deck = addCard(empty(), ny, 0);
    expect(whyNot(deck, nb, 0)).toBe('New Beginnings and New Year\'s New Beginnings cannot be in one deck');
    const both: Deck = { name: 'Test', lines: [{ card: nb.id, art: 0, count: 1 }, { card: ny.id, art: 0, count: 1 }], trinkets: [] };
    expect(cardsProblem(both, data.cards)).toMatch(/cannot be in one deck$/);
    expect(whyNot(removeCard(deck, ny.id, 0), nb, 0)).toBeNull();
  });
});

describe('the deck size cap', () => {
  it('R.cap a deck holds at most MAX_CARDS cards, even of a card with no Spellbook Limit', () => {
    const unlimited = data.cards.find((c) => c.limit === 0)!;
    let deck = empty();
    for (let i = 0; i < MAX_CARDS + 5; i++) deck = addCard(deck, unlimited, 0);
    expect(total(deck)).toBe(MAX_CARDS);
    expect(whyNot(deck, unlimited, 0)).toBe(`At most ${MAX_CARDS} cards per deck`);
    expect(problem({ ...deck, lines: [{ card: unlimited.id, art: 0, count: MAX_CARDS + 1 }] })).toBe(`At most ${MAX_CARDS} cards`);
  });
});
