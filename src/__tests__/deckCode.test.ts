import { describe, it, expect } from 'vitest';
import fixtureFile from './fixtures/deck-codes.json';
import tableFile from '../../public/cryptid-clash/deck_code_table.json';
import { readDeckCode, writeDeckCode, wrapRecord, DECK_CODE_PREFIX, type CodeTable, type Deck } from '@/lib/deckCode';

const fixtures = fixtureFile as { cases: { name: string; deck: Deck; code: string }[] };
const table = tableFile as CodeTable;

const show = (deck: Deck) => ({
  name: deck.name,
  lines: [...deck.lines]
    .map((l) => `${String(table.cards[l.card]).padStart(4, '0')}.${l.art} ${l.card} x${l.count}`)
    .sort(),
  trinkets: [...deck.trinkets].sort((a, b) => table.trinkets[a] - table.trinkets[b]),
});

const small = (): Deck => ({
  name: 'Small',
  lines: [
    { card: 'squonk', art: 0, count: 1 },
    { card: 'frost-aura', art: 0, count: 4 },
    { card: 'babe-the-blue-ox', art: 0, count: 2 },
  ],
  trinkets: ['banana', 'acorn'],
});

describe('deck codes', () => {
  it('has the game\'s examples', () => {
    expect(fixtures.cases.length).toBeGreaterThanOrEqual(5);
  });

  for (const c of fixtures.cases) {
    it(`C.1 ${c.name}: writes the game's code and reads it back`, () => {
      expect(writeDeckCode(c.deck, table)).toBe(c.code);
      const read = readDeckCode(c.code, table);
      expect('deck' in read).toBe(true);
      if ('deck' in read) expect(show(read.deck)).toEqual(show(c.deck));
    });
  }

  it('C.2 a deck in any line order, or with a card on two lines, writes one code', () => {
    const code = writeDeckCode(small(), table);
    const turned = small();
    turned.lines.reverse();
    turned.trinkets.reverse();
    expect(writeDeckCode(turned, table)).toBe(code);
    const split = small();
    split.lines[1] = { card: 'frost-aura', art: 0, count: 3 };
    split.lines.push({ card: 'frost-aura', art: 0, count: 1 });
    expect(writeDeckCode(split, table)).toBe(code);
    const token = small();
    token.lines.push({ card: 'skeleton-token', art: 0, count: 2 });
    expect(writeDeckCode(token, table)).toBe(code);
  });

  it('C.3 reads a pasted code with spaces, line breaks and a full stop around it', () => {
    const code = writeDeckCode(small(), table);
    for (const pasted of [`  ${code}  `, `${code}\n`, `\r\n${code}.`, `${code}, `]) {
      const read = readDeckCode(pasted, table);
      expect('deck' in read && show(read.deck)).toEqual(show(small()));
    }
  });

  it('C.4 tells what is no code from a code cut off or mistyped', () => {
    const code = writeDeckCode(small(), table);
    for (const not of ['hello', '', 'CC2-abcd', 'cc1-' + code.slice(4)]) {
      expect(readDeckCode(not, table)).toEqual({ error: 'not-a-code' });
    }
    expect(readDeckCode(code.slice(0, -4), table)).toEqual({ error: 'damaged' });
    expect(readDeckCode(DECK_CODE_PREFIX, table)).toEqual({ error: 'damaged' });
    expect(readDeckCode(code + '!', table)).toEqual({ error: 'damaged' });
    for (let i = DECK_CODE_PREFIX.length; i < code.length; i++) {
      const other = code[i] === 'A' ? 'B' : 'A';
      const wrong = code.slice(0, i) + other + code.slice(i + 1);
      expect('error' in readDeckCode(wrong, table), `a wrong character at ${i}`).toBe(true);
    }
  });

  it('C.5 a later version, or a card this table does not have, is a newer version', () => {
    expect(readDeckCode(wrapRecord([2, 0, 0, 0]), table)).toEqual({ error: 'newer-version' });
    expect(readDeckCode(wrapRecord([1, 0, 1, 0x80, 0x7d, 0, 1, 0]), table)).toEqual({ error: 'newer-version' });
    expect(readDeckCode(wrapRecord([1, 0, 0, 1, 0x80, 0x7d]), table)).toEqual({ error: 'newer-version' });
  });

  it('C.7 only spaces, tabs and line breaks are trimmed around a code; a name keeps a leading U+FEFF', () => {
    const code = writeDeckCode(small(), table);
    expect('deck' in readDeckCode(`\t ${code}\u00A0\r\n`, table)).toBe(true);
    expect(readDeckCode(`\uFEFF${code}`, table)).toEqual({ error: 'not-a-code' });
    expect(readDeckCode(`${code}\u0085`, table)).toEqual({ error: 'damaged' });
    const named = { ...small(), name: '\uFEFFBom' };
    const read = readDeckCode(writeDeckCode(named, table), table);
    expect('deck' in read && read.deck.name).toBe('\uFEFFBom');
    expect('deck' in read && writeDeckCode(read.deck, table)).toBe(writeDeckCode(named, table));
  });

  it('C.6 cuts a name to 32 characters, keeps an empty one, keeps other alphabets', () => {
    const deck = small();
    deck.name = 'x'.repeat(60);
    let read = readDeckCode(writeDeckCode(deck, table), table);
    expect('deck' in read && read.deck.name).toBe('x'.repeat(32));
    deck.name = '';
    read = readDeckCode(writeDeckCode(deck, table), table);
    expect('deck' in read && read.deck.name).toBe('');
    deck.name = 'Dëck ✦ 火';
    read = readDeckCode(writeDeckCode(deck, table), table);
    expect('deck' in read && read.deck.name).toBe(deck.name);
  });
});
