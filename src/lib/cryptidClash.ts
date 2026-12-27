import type { CodeTable } from '@/lib/deckCode';
import { facetIcon } from '@/lib/facetIcon';
import { base as IMAGES } from '@/data/cryptidClashImages.json';

export interface CcCost {
  aura: string;
  value: number;
}

export interface CcCard {
  id: string;
  number: number;
  name: string;
  type: 'beastie' | 'spell' | 'artifact' | 'terra' | 'aura';
  kind: number; // Beastie, Spell, Artifact, Terra, Aura
  auras: string[];
  cost: CcCost[];
  total_cost: number;
  attack: number;
  lp: number;
  tribe: string; // "Fearsome Critter"
  potion: boolean; 
  traits: string[];
  set?: string;
  terras: string[];
  text: string[]; // the printed text
  rarity: string;
  rarity_rank: number;
  series: string;
  limit: number; // Spellbook Limit
  collectible: boolean;
  arts: number[]; // 0 is the default illustration
  not_with?: { id: string; name: string }[];
}

export interface CcTrinket {
  id: string;
  number: number;
  name: string;
  text: string;
  picture: boolean;
}

export interface CcData {
  cards: CcCard[];
  trinkets: CcTrinket[];
  aura_types: string[];
  table: CodeTable;
}

const BASE = '/cryptid-clash'; // the card data

export function faceUrl(cardId: string, art: number, size: 240 | 480 = 240): string {
  return `${IMAGES}/faces/${size}/${cardId}${art > 0 ? `--${art}` : ''}.webp`;
}

export function trinketUrl(id: string): string {
  return `${IMAGES}/trinkets/${id}.webp`;
}

export function auraIcon(aura: string): string {
  return facetIcon('AuraSymbols', `${aura.charAt(0).toUpperCase()}${aura.slice(1)}`);
}

export const TRAIT_ALIASES: Record<string, string> = {
  Bloodsucker: 'Blood Sucker',
  'First-Strike': 'First Strike',
  'Self-Destruct': 'Self Destruct',
  Stoneskin: 'Stone Skin',
};

export function traitIcon(trait: string): string {
  return facetIcon('TraitsNoGlow', TRAIT_ALIASES[trait] ?? trait);
}

export function terraIcon(terra: string): string {
  return facetIcon('TerraNoGlow', terra);
}

export function auraLabel(aura: string): string {
  return aura.charAt(0).toUpperCase() + aura.slice(1);
}

let loading: Promise<CcData> | null = null;

export function loadCryptidClash(): Promise<CcData> {
  if (!loading) {
    loading = Promise.all([
      fetch(`${BASE}/cards.json`).then((r) => {
        if (!r.ok) throw new Error(`cards.json: ${r.status}`);
        return r.json();
      }),
      fetch(`${BASE}/deck_code_table.json`).then((r) => {
        if (!r.ok) throw new Error(`deck_code_table.json: ${r.status}`);
        return r.json();
      }),
    ])
      .then(([data, table]) => ({ ...data, table }) as CcData)
      .catch((e) => {
        loading = null;
        throw e;
      });
  }
  return loading;
}

// ---- the pool's filters and order

export const KINDS = ['ALL', 'BEASTIES', 'SPELLS', 'ARTIFACTS', 'TERRA', 'AURA'] as const;
export type Kind = (typeof KINDS)[number];
const KIND_TYPE: Record<Kind, CcCard['type'] | null> = { ALL: null, BEASTIES: 'beastie', SPELLS: 'spell', ARTIFACTS: 'artifact', TERRA: 'terra', AURA: 'aura' };

export const SORTS = ['A - Z', 'COST', 'RARITY', 'TYPE'] as const;
export type Sort = (typeof SORTS)[number];

export interface PoolFilter {
  kind: Kind;
  auras: string[]; 
  terra: string;
  trait: string;
  set: string;
  search: string;
  sort: Sort;
}

export const NO_FILTER: PoolFilter = { kind: 'ALL', auras: [], terra: '', trait: '', set: '', search: '', sort: 'A - Z' };

const byName = (a: CcCard, b: CcCard) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

export function filterCards(cards: CcCard[], f: PoolFilter): CcCard[] {
  const words = f.search.trim().toLowerCase();
  const type = KIND_TYPE[f.kind];
  const found = cards.filter(
    (c) =>
      (!type || c.type === type) &&
      (f.auras.length === 0 || c.auras.some((a) => f.auras.includes(a))) &&
      (!f.terra || c.terras.includes(f.terra)) &&
      (!f.trait || c.traits.includes(f.trait)) &&
      (!f.set || c.set === f.set) &&
      (!words || c.name.toLowerCase().includes(words) || c.text.some((t) => t.toLowerCase().includes(words))),
  );
  return found.sort((a, b) => {
    let c = 0;
    if (f.sort === 'COST') c = a.total_cost - b.total_cost;
    else if (f.sort === 'RARITY') c = b.rarity_rank - a.rarity_rank;
    else if (f.sort === 'TYPE') c = a.kind - b.kind;
    return c !== 0 ? c : byName(a, b);
  });
}

export function terrasOf(cards: CcCard[]): string[] {
  return [...new Set(cards.flatMap((c) => c.terras))].sort();
}

export const SETS = ['CN', 'NF', 'WN', 'UFO', 'Seance', 'Native'] as const;

export function setsOf(cards: CcCard[]): string[] {
  const have = new Set(cards.map((c) => c.set ?? ''));
  return SETS.filter((s) => have.has(s));
}

export function traitsOf(cards: CcCard[]): string[] {
  return [...new Set(cards.flatMap((c) => c.traits))].sort();
}

const TYPE_LABEL: Record<CcCard['type'], string> = { beastie: 'Beastie', spell: 'Spell', artifact: 'Artifact', terra: 'Terra', aura: 'Aura' };

export function typeLine(card: CcCard): string {
  const type = card.potion ? 'Potion' : TYPE_LABEL[card.type];
  return card.tribe ? `${type} ${card.tribe}` : type;
}
