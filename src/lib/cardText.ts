import { ELEMENTS, STATUS_EFFECTS, TERRAS } from '@/data/constants';
import { TRAIT_ALIASES, auraIcon, terraIcon, traitIcon } from '@/lib/cryptidClash';

export type ClausePart =
  | { kind: 'bonus'; terra: string; bonus: string }
  | { kind: 'ability'; label: string; damage: number | null; rest: string }
  | { kind: 'plain'; text: string };

const BONUS = /^(.+?)\s+((?:[+-]\d+ (?:ATK|LP)\s*)+)$/;
const ATTACK = /^([A-Z][A-Za-z0-9' .!&-]{1,34}?)\s*\((\d+) DMG\)\s*(?:[-–:]\s*(.*))?$/;
const POWER = /^([A-Z][A-Za-z0-9' !&-]{1,34}?):\s+(.+)$/;

export function clauseParts(line: string): ClausePart {
  const text = line.trim();
  const bonus = BONUS.exec(text);
  if (bonus && bonus[1].length <= 40) return { kind: 'bonus', terra: bonus[1].trim(), bonus: bonus[2].trim() };
  const attack = ATTACK.exec(text);
  if (attack) return { kind: 'ability', label: attack[1].trim(), damage: Number(attack[2]), rest: (attack[3] ?? '').trim() };
  const power = POWER.exec(text);
  if (power) return { kind: 'ability', label: power[1].trim(), damage: null, rest: power[2].trim() };
  return { kind: 'plain', text };
}

export function splitClauses(lines: string[]): { bonuses: { terra: string; bonus: string }[]; rules: Exclude<ClausePart, { kind: 'bonus' }>[] } {
  const bonuses: { terra: string; bonus: string }[] = [];
  const rules: Exclude<ClausePart, { kind: 'bonus' }>[] = [];
  for (const line of lines) {
    const part = clauseParts(line);
    if (part.kind === 'bonus') bonuses.push({ terra: part.terra, bonus: part.bonus });
    else rules.push(part);
  }
  return { bonuses, rules };
}

// ---- a word in brackets as its symbol

export interface TextSymbol {
  kind: 'aura' | 'status' | 'trait' | 'terra';
  label: string;
  src: string;
}

const AURAS: readonly string[] = ELEMENTS;
const STATUSES: readonly string[] = STATUS_EFFECTS;
const TEXT_TRAITS = ['Burrow', 'Convert', 'Defender', 'Fear', 'First Strike', 'Flash', 'Fleet', 'Flight', 'Immortal', 'Invisible', 'Magiproof', 'Regen', 'Self Destruct', 'Spectral',
  'Stone Skin', 'Trap', 'Unblockable', 'Venomous', ...Object.keys(TRAIT_ALIASES)];

export function symbolFor(word: string): TextSymbol | null {
  const w = word.trim();
  if (AURAS.includes(w)) return { kind: 'aura', label: w, src: auraIcon(w) };
  if (STATUSES.includes(w)) return { kind: 'status', label: w, src: `/assets/StatusEffects/${w}.png` };
  if (TEXT_TRAITS.includes(w)) return { kind: 'trait', label: w === 'Bloodsucker' ? w : (TRAIT_ALIASES[w] ?? w), src: traitIcon(w) };
  if ((TERRAS as readonly string[]).includes(w)) return { kind: 'terra', label: w, src: terraIcon(w) };
  return null;
}

export function textParts(text: string): (string | TextSymbol)[] {
  const parts: (string | TextSymbol)[] = [];
  let plain = '';
  let at = 0;
  for (const m of text.matchAll(/\(([^()]+)\)/g)) {
    const symbol = symbolFor(m[1]);
    if (!symbol) continue;
    plain += text.slice(at, m.index);
    if (plain) parts.push(plain);
    plain = '';
    parts.push(symbol);
    at = m.index + m[0].length;
  }
  plain += text.slice(at);
  if (plain) parts.push(plain);
  return parts;
}
