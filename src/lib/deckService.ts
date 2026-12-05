import { collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, startAfter, Timestamp, where, type DocumentSnapshot, type QueryConstraint } from 'firebase/firestore';
import { db } from './firebase';
import { ensureAnonymousUser } from './auth';
import { generateId } from './publishUtils';
import { buildDeckRecord, type DeckMeta, type PublishedDeck } from './deckRecord';
import { SAMPLE_DECKS } from '@/lib/sampleDecks';

const SAMPLES: PublishedDeck[] = import.meta.env.DEV ? SAMPLE_DECKS : [];

const DECKS = 'decks';

export class NoOwnerError extends Error {
  constructor() {
    super('anonymous sign-in failed');
  }
}
export const DECKS_PAGE = 24;

function fromDoc(data: Record<string, unknown>): PublishedDeck {
  const date = (v: unknown) => (v instanceof Timestamp ? v.toDate() : new Date());
  return {
    id: String(data.id ?? ''),
    game: 'cryptid-clash',
    name: String(data.name ?? ''),
    creator: String(data.creator ?? ''),
    code: String(data.code ?? ''),
    cardCount: typeof data.cardCount === 'number' ? data.cardCount : 0,
    auras: Array.isArray(data.auras) ? data.auras.filter((a): a is string => typeof a === 'string') : [],
    createdAt: date(data.createdAt),
    updatedAt: date(data.updatedAt),
    ...(typeof data.ownerUid === 'string' ? { ownerUid: data.ownerUid } : {}),
    remixedFrom: typeof data.remixedFrom === 'string' ? data.remixedFrom : null,
    remixedFromName: String(data.remixedFromName ?? ''),
  };
}

export async function publishDeck(meta: DeckMeta, options: { existing?: PublishedDeck; remixOf?: { id: string; name: string } | null } = {}): Promise<string> {
  const ownerUid = options.existing ? null : await ensureAnonymousUser();
  if (!options.existing && !ownerUid) throw new NoOwnerError();
  const record = buildDeckRecord(meta, { id: generateId(), ownerUid, now: new Date(), existing: options.existing, remixOf: options.remixOf });
  await setDoc(doc(db, DECKS, record.id), {
    ...record,
    createdAt: Timestamp.fromDate(record.createdAt),
    updatedAt: Timestamp.fromDate(record.updatedAt),
  });
  return record.id;
}

export async function fetchDeck(id: string): Promise<PublishedDeck | null> {
  const sample = SAMPLES.find((d) => d.id === id);
  if (sample) return sample;
  const snap = await getDoc(doc(db, DECKS, id));
  return snap.exists() ? fromDoc(snap.data()) : null;
}

export interface DeckPage {
  decks: PublishedDeck[];
  next: DocumentSnapshot | null; 
}

export async function fetchDecks(filters: { aura?: string } = {}, after?: DocumentSnapshot | null): Promise<DeckPage> {
  const parts: QueryConstraint[] = [];
  if (filters.aura) parts.push(where('auras', 'array-contains', filters.aura));
  parts.push(orderBy('createdAt', 'desc'));
  if (after) parts.push(startAfter(after));
  parts.push(limit(DECKS_PAGE));
  const samples = after ? [] : SAMPLES.filter((d) => !filters.aura || d.auras.includes(filters.aura));
  try {
    const snap = await getDocs(query(collection(db, DECKS), ...parts));
    return {
      decks: [...snap.docs.map((d) => fromDoc(d.data())), ...samples],
      next: snap.docs.length === DECKS_PAGE ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (e) {
    if (SAMPLES.length === 0) throw e;
    console.warn('The decks could not be read from the database; showing the sample decks only:', e);
    return { decks: samples, next: null };
  }
}
