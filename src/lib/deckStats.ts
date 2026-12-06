import type { CcCard } from '@/lib/cryptidClash';
import type { Deck } from '@/lib/deckCode';

export const CURVE_TOP = 7;
export const OPENING_HAND = 7;
export const ODDS_TURNS = 5;

export const RARITIES = ['bronze', 'silver', 'gold', 'platinum'] as const;

export interface CurveBucket {
  cost: number; 
  n: number;
  byAura: Record<string, number>; 
}

export interface AuraBalance {
  aura: string;
  demand: number; // cost symbols the Spells ask for
  supply: number; // Aura cards of this type
}

export interface DeckStats {
  cards: number;
  auras: number; // Aura cards
  spells: number; // every other card
  beasties: number;
  avgCost: number; 
  curve: CurveBucket[];
  types: { type: CcCard['type']; n: number }[]; 
  cardAuras: { aura: string; n: number }[]; 
  balance: AuraBalance[]; 
  anySupply: number; 
  rarity: { rarity: string; n: number }[]; 
  avgAttack: number; 
  avgLp: number;
  traits: { trait: string; n: number }[]; 
}

const TYPE_ORDER: CcCard['type'][] = ['beastie', 'spell', 'artifact', 'terra', 'aura'];

const round2 = (x: number) => Math.round(x * 100) / 100;

export function cardAura(card: CcCard): string {
  const typed = [...new Set(card.cost.filter((c) => c.value > 0 && c.aura !== 'neutral').map((c) => c.aura))];
  return typed.length === 0 ? 'neutral' : typed.length === 1 ? typed[0] : 'multi';
}

interface Copies {
  card: CcCard;
  n: number;
}

function copies(deck: Deck, cards: CcCard[]): Copies[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const n = new Map<string, number>();
  for (const l of deck.lines) if (byId.has(l.card)) n.set(l.card, (n.get(l.card) ?? 0) + l.count);
  return [...n].map(([id, k]) => ({ card: byId.get(id)!, n: k }));
}

const byCountThenName = <T extends { n: number }>(key: (x: T) => string) => (a: T, b: T) => b.n - a.n || key(a).localeCompare(key(b));

export function deckStats(deck: Deck, cards: CcCard[]): DeckStats {
  const all = copies(deck, cards);
  const spells = all.filter((x) => x.card.type !== 'aura');
  const auraCards = all.filter((x) => x.card.type === 'aura');
  const sum = (xs: Copies[], f: (card: CcCard) => number = () => 1) => xs.reduce((s, x) => s + x.n * f(x.card), 0);

  const nSpells = sum(spells);
  const cast = spells.filter((x) => x.card.type !== 'terra');
  const nCast = sum(cast);
  const curve: CurveBucket[] = Array.from({ length: CURVE_TOP + 1 }, (_, cost) => ({ cost, n: 0, byAura: {} }));
  const cardAuraN = new Map<string, number>();
  const demand = new Map<string, number>();
  for (const { card, n } of cast) {
    const b = curve[Math.min(card.total_cost, CURVE_TOP)];
    const a = cardAura(card);
    b.n += n;
    b.byAura[a] = (b.byAura[a] ?? 0) + n;
    cardAuraN.set(a, (cardAuraN.get(a) ?? 0) + n);
    for (const c of card.cost) if (c.value > 0) demand.set(c.aura, (demand.get(c.aura) ?? 0) + c.value * n);
  }

  const supply = new Map<string, number>();
  let anySupply = 0;
  for (const { card, n } of auraCards) {
    for (const a of card.auras) {
      if (a === 'special') anySupply += n;
      else supply.set(a, (supply.get(a) ?? 0) + n);
    }
  }
  const balance = [...new Set([...demand.keys(), ...supply.keys()])]
    .map((aura) => ({ aura, demand: demand.get(aura) ?? 0, supply: supply.get(aura) ?? 0 }))
    .sort((a, b) => Number(a.aura === 'neutral') - Number(b.aura === 'neutral') || b.demand - a.demand || b.supply - a.supply || a.aura.localeCompare(b.aura));

  const beasties = all.filter((x) => x.card.type === 'beastie');
  const nBeasties = sum(beasties);
  const traitN = new Map<string, number>();
  for (const { card, n } of all) for (const t of card.traits) traitN.set(t, (traitN.get(t) ?? 0) + n);

  return {
    cards: sum(all),
    auras: sum(auraCards),
    spells: nSpells,
    beasties: nBeasties,
    avgCost: nCast ? round2(sum(cast, (c) => c.total_cost) / nCast) : 0,
    curve,
    types: TYPE_ORDER.map((type) => ({ type, n: sum(all.filter((x) => x.card.type === type)) })).filter((t) => t.n > 0),
    cardAuras: [...cardAuraN].map(([aura, n]) => ({ aura, n })).sort(byCountThenName((x) => x.aura)),
    balance,
    anySupply,
    rarity: RARITIES.map((rarity) => ({ rarity, n: sum(all.filter((x) => x.card.rarity === rarity)) })),
    avgAttack: nBeasties ? round2(sum(beasties, (c) => c.attack) / nBeasties) : 0,
    avgLp: nBeasties ? round2(sum(beasties, (c) => c.lp) / nBeasties) : 0,
    traits: [...traitN].map(([trait, n]) => ({ trait, n })).sort(byCountThenName((x) => x.trait)),
  };
}

export function unmetAuras(stats: DeckStats): string[] {
  if (stats.anySupply > 0) return [];
  return stats.balance.filter((b) => b.aura !== 'neutral' && b.demand > 0 && b.supply === 0).map((b) => b.aura);
}

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function drawChance(size: number, hits: number, seen: number, atLeast = 1): number {
  seen = Math.min(seen, size);
  if (atLeast <= 0) return 1;
  const all = choose(size, seen);
  if (all === 0) return 0;
  let miss = 0;
  for (let k = 0; k < atLeast; k++) miss += choose(hits, k) * choose(size - hits, seen - k);
  return Math.min(1, Math.max(0, 1 - miss / all));
}

export function seenBy(turn: number): number {
  return OPENING_HAND + turn;
}

export function oddsByTurn(size: number, hits: number, atLeast = 1): number[] {
  return Array.from({ length: ODDS_TURNS + 1 }, (_, turn) => drawChance(size, hits, seenBy(turn), atLeast));
}
