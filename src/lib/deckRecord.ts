import { cleanDeckName } from '@/lib/deckCode';

export const CREATOR_MAX = 40;
export const AURAS_MAX = 12;

export interface PublishedDeck {
  id: string;
  game: 'cryptid-clash';
  name: string;
  creator: string;
  code: string;
  cardCount: number;
  auras: string[];
  createdAt: Date;
  updatedAt: Date;
  ownerUid?: string;
  remixedFrom: string | null;
  remixedFromName: string;
}

export interface DeckMeta {
  name: string;
  creator: string;
  code: string;
  cardCount: number;
  auras: string[];
}

export function cleanCreator(creator: string): string {
  return creator.trim().slice(0, CREATOR_MAX);
}

export function buildDeckRecord(
  meta: DeckMeta,
  as: { id: string; ownerUid: string | null; now: Date; existing?: PublishedDeck; remixOf?: { id: string; name: string } | null },
): PublishedDeck {
  const { existing } = as;
  const ownerUid = existing ? existing.ownerUid : (as.ownerUid ?? undefined);
  return {
    id: existing ? existing.id : as.id,
    game: 'cryptid-clash',
    name: cleanDeckName(meta.name),
    creator: cleanCreator(meta.creator),
    code: meta.code,
    cardCount: meta.cardCount,
    auras: meta.auras.slice(0, AURAS_MAX),
    createdAt: existing ? existing.createdAt : as.now,
    updatedAt: as.now,
    ...(ownerUid ? { ownerUid } : {}),
    remixedFrom: existing ? existing.remixedFrom : (as.remixOf?.id ?? null),
    remixedFromName: existing ? existing.remixedFromName : (as.remixOf?.name ?? ''),
  };
}

export function ownsDeck(deck: { ownerUid?: string }, uid: string | null): boolean {
  return !!deck.ownerUid && deck.ownerUid === uid;
}

export function publishPlan(editing: { id: string; name: string } | null, existing: PublishedDeck | null, uid: string | null): 'new' | 'update' | 'detached' {
  if (!editing) return 'new';
  return existing && ownsDeck(existing, uid) ? 'update' : 'detached';
}
