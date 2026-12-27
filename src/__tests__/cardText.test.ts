import { describe, it, expect } from 'vitest';
import { clauseParts, splitClauses, symbolFor, textParts } from '@/lib/cardText';
import cardsFile from '../../public/cryptid-clash/cards.json';
import { auraIcon, terraIcon, traitIcon } from '@/lib/cryptidClash';

describe('a card clause, split for showing', () => {
  it('X.1 a Terra bonus is its Terra and its bonus', () => {
    expect(clauseParts('Snowing  +25 ATK')).toEqual({ kind: 'bonus', terra: 'Snowing', bonus: '+25 ATK' });
    expect(clauseParts('Ocean +15 ATK +15 LP')).toEqual({ kind: 'bonus', terra: 'Ocean', bonus: '+15 ATK +15 LP' });
  });

  it('X.2 a Power or an Attack is its name, its Damage and the rest', () => {
    expect(clauseParts('Munch Crunch: Place a Beastie you control into Limbo.')).toEqual({ kind: 'ability', label: 'Munch Crunch', damage: null, rest: 'Place a Beastie you control into Limbo.' });
    expect(clauseParts('Insatiable Hunger (35 DMG) - This attack deals +10 DMG.')).toEqual({ kind: 'ability', label: 'Insatiable Hunger', damage: 35, rest: 'This attack deals +10 DMG.' });
    expect(clauseParts('Gorge (30 DMG)')).toEqual({ kind: 'ability', label: 'Gorge', damage: 30, rest: '' });
    expect(clauseParts('ARENA: Reduce all Combat Damage this page would take to 0.')).toEqual({ kind: 'ability', label: 'ARENA', damage: null, rest: 'Reduce all Combat Damage this page would take to 0.' });
  });

  it('X.3 anything else is plain text, a sentence with a colon far inside it too', () => {
    expect(clauseParts('This Beastie can only be contracted during December.')).toEqual({ kind: 'plain', text: 'This Beastie can only be contracted during December.' });
    expect(clauseParts('Destroy all (Snowing) Terra, if able. Fatigue all opposing Beasties: every one.').kind).toBe('plain');
    expect(clauseParts('Woodlands')).toEqual({ kind: 'plain', text: 'Woodlands' });
  });

  it('X.4 a card\'s clauses come as its bonuses, then everything else in the printed order', () => {
    const split = splitClauses(['Snowing  +25 ATK', 'Only in December.', 'North Pole  +25 ATK', 'Bite (20 DMG)']);
    expect(split.bonuses).toEqual([{ terra: 'Snowing', bonus: '+25 ATK' }, { terra: 'North Pole', bonus: '+25 ATK' }]);
    expect(split.rules.map((r) => r.kind)).toEqual(['plain', 'ability']);
  });

  it('X.5 a word in brackets that has a symbol is that symbol; (Roll), (Flip) and plain asides stay words', () => {
    expect(symbolFor('Poison')).toEqual({ kind: 'status', label: 'Poison', src: '/assets/StatusEffects/Poison.png' });
    expect(symbolFor('Frost')).toEqual({ kind: 'aura', label: 'Frost', src: '/assets/facet-icons/AuraSymbols/Frost.webp' });
    expect(symbolFor('Regen')).toEqual({ kind: 'trait', label: 'Regen', src: '/assets/facet-icons/TraitsNoGlow/Regen.webp' });
    expect(symbolFor('Full Moon')).toEqual({ kind: 'terra', label: 'Full Moon', src: '/assets/facet-icons/TerraNoGlow/Full%20Moon.webp' });
    expect(symbolFor('Forest')?.kind).toBe('aura');
    expect(symbolFor('Stoneskin')?.src).toBe('/assets/facet-icons/TraitsNoGlow/Stone%20Skin.webp');
    expect(symbolFor('First-Strike')?.src).toBe('/assets/facet-icons/TraitsNoGlow/First%20Strike.webp');
    expect(symbolFor('Bloodsucker')?.src).toBe('/assets/facet-icons/TraitsNoGlow/Blood%20Sucker.webp');
    for (const word of ['Roll', 'Flip', 'rounded down', '10 DMG', 'including your own', 'Light Aura', '1']) expect(symbolFor(word), word).toBeNull();
    expect(textParts('Fiery Pick (50 DMG) - (Burn) x(Roll).')).toEqual([
      'Fiery Pick (50 DMG) - ',
      { kind: 'status', label: 'Burn', src: '/assets/StatusEffects/Burn.png' },
      ' x(Roll).',
    ]);
    expect(textParts('Draw a Page.')).toEqual(['Draw a Page.']);
  });

  it('X.6 every bracketed name in the exported card text is a symbol or one of the known plain ones', () => {
    const plain = new Set(['Roll', 'Flip', 'including your own', 'Light Aura', '1', 'rounded down', 'this effect does not stack', 'X DMG']);
    const unknown = new Set<string>();
    for (const card of cardsFile.cards)
      for (const line of card.text)
        for (const m of line.matchAll(/\(([^()]+)\)/g)) if (/^[A-Z][A-Za-z-]*( [A-Z][A-Za-z]*)?$/.test(m[1]) && !symbolFor(m[1]) && !plain.has(m[1])) unknown.add(m[1]); // a name, not an aside
    expect([...unknown]).toEqual([]);
  });
});

describe('the deck pages\' symbols', () => {
  const files = new Set(Object.keys(import.meta.glob('/public/assets/facet-icons/*/*.webp')));
  const exists = (url: string) => files.has(`/public${decodeURIComponent(url)}`);

  it('X.7 every Aura type, Trait and Terra bonus the game\'s cards name has a small icon', () => {
    const missing = [
      ...cardsFile.aura_types.map(auraIcon),
      ...cardsFile.cards.flatMap((c) => c.traits).map(traitIcon),
      ...cardsFile.cards.flatMap((c) => splitClauses(c.text).bonuses.map((b) => terraIcon(b.terra))),
    ].filter((url) => !exists(url));
    expect([...new Set(missing)]).toEqual([]);
  });
});
