import type { CcCard, CcTrinket } from '@/lib/cryptidClash';
import type { Deck } from '@/lib/deckCode';

export const MIN_CARDS = 40;
export const MAX_TRINKETS = 4;
export const MAX_CARDS = 99;

export function limitOf(card: CcCard): number {
  return card.limit > 0 ? card.limit : Infinity;
}

export function countOf(deck: Deck, cardId: string, art?: number): number {
  let n = 0;
  for (const l of deck.lines) if (l.card === cardId && (art === undefined || l.art === art)) n += l.count;
  return n;
}

export function total(deck: Deck): number {
  return deck.lines.reduce((n, l) => n + l.count, 0);
}

export function copiesText(own: number, all: number, limit: number): { own: string; rest: string } {
  const of = limit > 0 ? `/${limit}` : '';
  return { own: String(own), rest: all === own ? of : ` · ${all}${of}` };
}

export function notWithIn(deck: Deck, card: CcCard): { id: string; name: string } | null {
  for (const other of card.not_with ?? []) if (countOf(deck, other.id) > 0) return other;
  return null;
}

export function whyNot(deck: Deck, card: CcCard, art: number): string | null {
  if (!card.arts.includes(art)) return 'No such art';
  const other = notWithIn(deck, card);
  if (other) return `${card.name} and ${other.name} cannot be in one deck`;
  if (countOf(deck, card.id) >= limitOf(card)) return `Limit ${card.limit} per deck`;
  if (total(deck) >= MAX_CARDS) return `At most ${MAX_CARDS} cards per deck`;
  return null;
}

export function addCard(deck: Deck, card: CcCard, art: number): Deck {
  if (whyNot(deck, card, art) !== null) return deck;
  const at = deck.lines.findIndex((l) => l.card === card.id && l.art === art);
  const lines =
    at >= 0
      ? deck.lines.map((l, i) => (i === at ? { ...l, count: l.count + 1 } : l))
      : [...deck.lines, { card: card.id, art, count: 1 }];
  return { ...deck, lines };
}

export function removeCard(deck: Deck, cardId: string, art: number): Deck {
  const at = deck.lines.findIndex((l) => l.card === cardId && l.art === art);
  if (at < 0) return deck;
  const lines =
    deck.lines[at].count > 1
      ? deck.lines.map((l, i) => (i === at ? { ...l, count: l.count - 1 } : l))
      : deck.lines.filter((_, i) => i !== at);
  return { ...deck, lines };
}

export function whyNotTrinket(deck: Deck, id: string): string | null {
  if (deck.trinkets.includes(id)) return 'Already in the deck';
  if (deck.trinkets.length >= MAX_TRINKETS) return `At most ${MAX_TRINKETS} Trinkets`;
  return null;
}

export function addTrinket(deck: Deck, id: string): Deck {
  if (whyNotTrinket(deck, id) !== null) return deck;
  return { ...deck, trinkets: [...deck.trinkets, id] };
}

export function removeTrinket(deck: Deck, id: string): Deck {
  return deck.trinkets.includes(id) ? { ...deck, trinkets: deck.trinkets.filter((t) => t !== id) } : deck;
}

export function problem(deck: Deck, cards?: CcCard[]): string | null {
  if (!deck.name.trim()) return 'Name the deck';
  return cardsProblem(deck, cards);
}

export function cardsProblem(deck: Deck, cards?: CcCard[]): string | null {
  if (cards) {
    for (const card of cards) {
      if (card.limit > 0 && countOf(deck, card.id) > card.limit) return `${card.name}: limit ${card.limit} per deck`;
    }
    for (const card of cards) {
      const other = countOf(deck, card.id) > 0 ? notWithIn(deck, card) : null;
      if (other) return `${card.name} and ${other.name} cannot be in one deck`;
    }
  }
  const n = total(deck);
  if (n < MIN_CARDS) return `Add ${MIN_CARDS - n} ${MIN_CARDS - n === 1 ? 'more card' : 'more cards'} (${MIN_CARDS} minimum)`;
  if (deck.trinkets.length > MAX_TRINKETS) return `At most ${MAX_TRINKETS} Trinkets`;
  if (n > MAX_CARDS) return `At most ${MAX_CARDS} cards`;
  return null;
}

export function isBlank(deck: Deck): boolean {
  return total(deck) === 0 && deck.trinkets.length === 0 && !deck.name.trim();
}

export function sortedLines(deck: Deck, cards: CcCard[]): { card: CcCard; art: number; count: number }[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const end = (c: CcCard) => (c.type === 'terra' ? 1 : c.type === 'aura' ? 2 : 0);
  return deck.lines
    .flatMap((l) => {
      const card = byId.get(l.card);
      return card ? [{ card, art: l.art, count: l.count }] : [];
    })
    .sort(
      (a, b) =>
        end(a.card) - end(b.card) ||
        (end(a.card) === 0 ? a.card.total_cost - b.card.total_cost : 0) ||
        (a.card.name < b.card.name ? -1 : a.card.name > b.card.name ? 1 : a.art - b.art),
    );
}

export const KIND_NAMES: Record<CcCard['type'], [string, string]> = {
  beastie: ['Beastie', 'Beasties'],
  spell: ['Spell', 'Spells'],
  artifact: ['Artifact', 'Artifacts'],
  terra: ['Terra', 'Terra'],
  aura: ['Aura', 'Aura'],
};
export function groupedLines(deck: Deck, cards: CcCard[]): { type: CcCard['type']; label: string; n: number; lines: ReturnType<typeof sortedLines> }[] {
  const lines = sortedLines(deck, cards);
  return (Object.keys(KIND_NAMES) as CcCard['type'][]).flatMap((type) => {
    const of = lines.filter((l) => l.card.type === type);
    const n = of.reduce((sum, l) => sum + l.count, 0);
    return of.length > 0 ? [{ type, label: KIND_NAMES[type][1], n, lines: of }] : [];
  });
}

export function kindCounts(deck: Deck, cards: CcCard[]): { label: string; n: number }[] {
  return groupedLines(deck, cards).map(({ type, n }) => ({ label: KIND_NAMES[type][n === 1 ? 0 : 1], n }));
}

export function trinketsOf(deck: Deck, trinkets: CcTrinket[]): CcTrinket[] {
  const byId = new Map(trinkets.map((t) => [t.id, t]));
  return deck.trinkets.flatMap((id) => byId.get(id) ?? []);
}

export function aurasOf(deck: Deck, cards: CcCard[]): string[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const counts = new Map<string, number>();
  for (const l of deck.lines) {
    const card = byId.get(l.card);
    if (!card) continue;
    const paid = new Set(card.cost.filter((c) => c.value >= 1 && c.aura !== 'neutral').map((c) => c.aura));
    for (const a of paid) counts.set(a, (counts.get(a) ?? 0) + l.count);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([a]) => a);
}

export function fitToRules(deck: Deck, cards: CcCard[], trinketIds: string[]): { deck: Deck; notes: string[] } {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const notes: string[] = [];
  const lines: Deck['lines'] = [];
  const asked = new Map<string, number>();
  const artNoted = new Set<string>();
  let unknownCards = 0;
  for (const line of deck.lines) {
    const card = byId.get(line.card);
    if (line.count <= 0) continue;
    if (!card) {
      unknownCards += line.count;
      continue;
    }
    let art = line.art;
    if (!card.arts.includes(art)) {
      art = 0;
      if (!artNoted.has(card.id)) notes.push(`${card.name}: an art this site does not have, shown in its standard art`);
      artNoted.add(card.id);
    }
    asked.set(card.id, (asked.get(card.id) ?? 0) + line.count);
    const have = lines.reduce((n, l) => (l.card === card.id ? n + l.count : n), 0);
    const count = Math.min(line.count, limitOf(card) - have);
    if (count <= 0) continue;
    const at = lines.findIndex((l) => l.card === card.id && l.art === art);
    if (at >= 0) lines[at] = { ...lines[at], count: lines[at].count + count };
    else lines.push({ card: card.id, art, count });
  }
  const cut: string[] = [];
  for (const [id, n] of asked) {
    const card = byId.get(id)!;
    if (n > limitOf(card)) cut.push(`${card.name}: ${n} copies cut to its limit of ${card.limit}`);
  }
  const known = [...new Set(deck.trinkets.filter((t) => trinketIds.includes(t)))];
  const trinkets = known.slice(0, MAX_TRINKETS);
  const all = [...cut, ...notes];
  if (known.length > MAX_TRINKETS) all.push(`Trinkets cut to ${MAX_TRINKETS}`);
  if (unknownCards > 0) all.push(`${unknownCards} ${unknownCards === 1 ? 'card' : 'cards'} this site does not know ${unknownCards === 1 ? 'was' : 'were'} left out`);
  const unknownTrinkets = new Set(deck.trinkets.filter((t) => !trinketIds.includes(t))).size;
  if (unknownTrinkets > 0) all.push(`${unknownTrinkets} ${unknownTrinkets === 1 ? 'Trinket' : 'Trinkets'} this site does not know ${unknownTrinkets === 1 ? 'was' : 'were'} left out`);
  return { deck: { name: deck.name, lines, trinkets }, notes: all };
}
