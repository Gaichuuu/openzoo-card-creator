import { describe, it, expect } from 'vitest';
import data from '../../public/cryptid-clash/cards.json';
import table from '../../public/cryptid-clash/deck_code_table.json';
import images from '../../public/cryptid-clash/images.json';

const pictures = new Set(images.files);
const cardNumbers = table.cards as Record<string, number>;
const trinketNumbers = table.trinkets as Record<string, number>;

describe('the Cryptid Clash card export', () => {
  it('T.1 every card and Trinket has its number in the table, and the same one', () => {
    expect(data.cards.length).toBeGreaterThan(150);
    for (const c of data.cards) expect(cardNumbers[c.id], c.id).toBe(c.number);
    for (const t of data.trinkets) expect(trinketNumbers[t.id], t.id).toBe(t.number);
  });

  it('T.2 no number is given twice', () => {
    expect(new Set(Object.values(cardNumbers)).size).toBe(Object.keys(cardNumbers).length);
    expect(new Set(Object.values(trinketNumbers)).size).toBe(Object.keys(trinketNumbers).length);
  });

  it('T.4 the pictures come from the CDN folder of one upload', () => {
    expect(images.base).toMatch(/^https:\/\/[a-z0-9.-]+\/oz\/cryptid-clash\/[0-9a-f]{12}$/);
  });

  it('T.3 every art of every card has its picture in both sizes, every Trinket its own', () => {
    expect(pictures.size).toBeGreaterThan(300);
    for (const c of data.cards)
      for (const art of c.arts)
        for (const size of ['240', '480']) {
          const file = `faces/${size}/${c.id}${art === 0 ? '' : `--${art}`}.webp`;
          expect(pictures.has(file), file).toBe(true);
        }
    for (const t of data.trinkets) if (t.picture) expect(pictures.has(`trinkets/${t.id}.webp`), t.id).toBe(true);
  });
});
