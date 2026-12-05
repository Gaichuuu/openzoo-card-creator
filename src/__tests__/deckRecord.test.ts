import { describe, it, expect } from 'vitest';
import { buildDeckRecord, cleanCreator, ownsDeck, publishPlan, AURAS_MAX, CREATOR_MAX, type PublishedDeck } from '@/lib/deckRecord';
import { cleanDeckName, DECK_NAME_MAX } from '@/lib/deckCode';
import { MAX_CARDS } from '@/lib/deckRules';

const meta = { name: 'Burn It Down', creator: 'Sam', code: 'CC1-AQVGbGFtZQ', cardCount: 40, auras: ['flame', 'neutral'] };
const NOW = new Date('2026-12-03T10:00:00Z');
const LATER = new Date('2026-12-05T08:30:00Z');

const existing: PublishedDeck = {
  id: 'deck-1',
  game: 'cryptid-clash',
  name: 'Old Name',
  creator: 'Sam',
  code: 'CC1-old',
  cardCount: 40,
  auras: ['frost'],
  createdAt: NOW,
  updatedAt: NOW,
  ownerUid: 'uid-sam',
  remixedFrom: 'deck-0',
  remixedFromName: 'The First',
};

describe('a published deck\'s record', () => {
  it('S.1 a new deck has every field the list and the page need', () => {
    const rec = buildDeckRecord(meta, { id: 'deck-9', ownerUid: 'uid-sam', now: NOW });
    expect(rec).toEqual({
      id: 'deck-9',
      game: 'cryptid-clash',
      name: 'Burn It Down',
      creator: 'Sam',
      code: 'CC1-AQVGbGFtZQ',
      cardCount: 40,
      auras: ['flame', 'neutral'],
      createdAt: NOW,
      updatedAt: NOW,
      ownerUid: 'uid-sam',
      remixedFrom: null,
      remixedFromName: '',
    });
  });

  it('S.2 an edit keeps the id, the creation date, the owner and what it was made from', () => {
    const rec = buildDeckRecord(meta, { id: 'ignored', ownerUid: 'someone-else', now: LATER, existing, remixOf: { id: 'x', name: 'X' } });
    expect(rec.id).toBe('deck-1');
    expect(rec.createdAt).toEqual(NOW);
    expect(rec.updatedAt).toEqual(LATER);
    expect(rec.ownerUid).toBe('uid-sam');
    expect(rec.remixedFrom).toBe('deck-0');
    expect(rec.remixedFromName).toBe('The First');
    expect(rec.name).toBe('Burn It Down');
    expect(rec.code).toBe(meta.code);
    expect(rec.auras).toEqual(['flame', 'neutral']);
  });

  it('S.3 a clone names the deck it was made from and is a deck of its own', () => {
    const rec = buildDeckRecord(meta, { id: 'deck-10', ownerUid: 'uid-kim', now: LATER, remixOf: { id: existing.id, name: existing.name } });
    expect(rec.id).toBe('deck-10');
    expect(rec.id).not.toBe(existing.id);
    expect(rec.ownerUid).toBe('uid-kim');
    expect(rec.remixedFrom).toBe('deck-1');
    expect(rec.remixedFromName).toBe('Old Name');
    expect(rec.createdAt).toEqual(LATER);
  });

  it('S.4 with no sign-in the deck has no owner stamp (it cannot be edited later), as a card', () => {
    const rec = buildDeckRecord(meta, { id: 'deck-11', ownerUid: null, now: NOW });
    expect('ownerUid' in rec).toBe(false);
  });

  it('S.5 the names are trimmed and cut to what the database accepts', () => {
    const rec = buildDeckRecord({ ...meta, name: '  ' + 'n'.repeat(50) + ' ', creator: ' ' + 'c'.repeat(60), auras: Array.from({ length: 20 }, (_, i) => 'a' + i) }, { id: 'd', ownerUid: 'u', now: NOW });
    expect(rec.name).toBe('n'.repeat(32));
    expect(rec.creator).toBe('c'.repeat(CREATOR_MAX));
    expect(rec.auras).toHaveLength(12);
    expect(cleanCreator('   ')).toBe('');
  });

  it('S.6 an Update goes over the page only while this browser owns it; otherwise it says so instead of making a new deck', () => {
    expect(publishPlan(null, null, 'uid-sam')).toBe('new');
    expect(publishPlan({ id: 'deck-1', name: 'Old Name' }, existing, 'uid-sam')).toBe('update');
    expect(publishPlan({ id: 'deck-1', name: 'Old Name' }, existing, 'uid-kim')).toBe('detached');
    expect(publishPlan({ id: 'deck-1', name: 'Old Name' }, existing, null)).toBe('detached');
    expect(publishPlan({ id: 'deck-1', name: 'Old Name' }, null, 'uid-sam')).toBe('detached');
    const ownerless = { ...existing };
    delete ownerless.ownerUid;
    expect(publishPlan({ id: 'deck-1', name: 'Old Name' }, ownerless, null)).toBe('detached');
    expect([ownsDeck(existing, 'uid-sam'), ownsDeck(existing, 'uid-kim'), ownsDeck(ownerless, null)]).toEqual([true, false, false]);
  });
});

describe('the record\'s limits and the database\'s rules', () => {
  const rules = Object.values(import.meta.glob('/firestore.rules', { query: '?raw', import: 'default', eager: true }))[0] as string;
  const deckRules = rules.slice(rules.indexOf('function isValidDeckDocument'));
  const bound = (field: string, op: string) => {
    const m = new RegExp(`data\\.${field}(?:\\.size\\(\\))? ${op} (\\d+)`).exec(deckRules);
    return m ? Number(m[1]) : NaN;
  };

  it('D.1 firestore.rules accepts exactly what the site writes', () => {
    expect(bound('name', '<=')).toBe(DECK_NAME_MAX);
    expect(bound('creator', '<=')).toBe(CREATOR_MAX);
    expect(bound('auras', '<=')).toBe(AURAS_MAX);
    expect(bound('cardCount', '<=')).toBe(MAX_CARDS);
    expect(bound('remixedFromName', '<=')).toBe(DECK_NAME_MAX);
  });

  it('D.2 the stored name is the code\'s name: trimmed, then cut', () => {
    const record = buildDeckRecord({ ...meta, name: '  Frost Rush ' }, { id: 'x', ownerUid: 'u', now: NOW });
    expect(record.name).toBe('Frost Rush');
    expect(record.name).toBe(cleanDeckName('  Frost Rush '));
    const long = '  ' + 'a'.repeat(31) + '\u{1F525}';
    expect(buildDeckRecord({ ...meta, name: long }, { id: 'x', ownerUid: 'u', now: NOW }).name).toBe('a'.repeat(31));
  });
});
