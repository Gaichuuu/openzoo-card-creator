import type { PublishedDeck } from '@/lib/deckRecord';

const ROWS = [
  { id: 'sample-flame', name: 'Flame Starter', creator: 'OpenZoo', code: 'CC1-AQVGbGFtZQ0WAAIoAAI3AAU8AAU9AAxQAAFVAAJ6AAGHAQABqQEABa0BAAKwAQABugEAAQEGug', cardCount: 40, auras: ["flame"], day: 1, updatedDay: 3, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-frost', name: 'Frost Starter', creator: 'OpenZoo', code: 'CC1-AQVGcm9zdAwDAAYWAAI0AAFFAAJGAAxHAARIAANLAAVeAAF6AAGzAQABuwEAAgEaDw', cardCount: 40, auras: ["frost"], day: 1, updatedDay: 1, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-dark', name: 'Dark Starter', creator: 'OpenZoo', code: 'CC1-AQREYXJrDwIAARQAARUAARYAAiIADCYAAm0AA3cABHoAAXwAAYgBAAKSAQAEpgEAAqoBAAO5AQABAQSc', cardCount: 40, auras: ["dark"], day: 2, updatedDay: 2, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-lightning', name: 'Lightning Starter', creator: 'OpenZoo', code: 'CC1-AQlMaWdodG5pbmcPDQACFgACagAMawACbAABbgABbwACcQACegABhgEAAogBAAKLAQACjAEABKcBAAKrAQADARA3', cardCount: 40, auras: ["lightning"], day: 2, updatedDay: 2, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-earth', name: 'Earth Starter', creator: 'OpenZoo', code: 'CC1-AQVFYXJ0aA8RAAEWAAIXAAIaAAQoAAIxAAwzAAFKAAJgAAFtAAN2AAJ6AAGDAQACrQEAAq8BAAMBGLk', cardCount: 40, auras: ["earth"], day: 2, updatedDay: 2, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-forest', name: 'Forest Starter', creator: 'OpenZoo', code: 'CC1-AQZGb3Jlc3QPAgABCwADFgACQgAMQwABRAABTgACTwACUwADbQADegABggEAAYgBAAKRAQAErQEAAgESAw', cardCount: 40, auras: ["forest"], day: 3, updatedDay: 3, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-water', name: 'Water Starter', creator: 'OpenZoo', code: 'CC1-AQVXYXRlcgwWAAIcAARhAANlAAJmAAVtAANwAAF6AAGIAQACrAEAArUBAAq2AQAFARFr', cardCount: 40, auras: ["water"], day: 3, updatedDay: 3, remixedFrom: null, remixedFromName: '' },
  { id: 'sample-light', name: 'Light Starter', creator: '', code: 'CC1-AQVMaWdodA8CAAEOAAEWAAIkAAIuAAFNAAJaAAFnAAxoAANpAANtAAN6AAGIAQACowEABLIBAAIBHqw', cardCount: 40, auras: ["light"], day: 3, updatedDay: 3, remixedFrom: 'sample-flame', remixedFromName: 'Flame Starter' },
];

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 18, 0, 0));

export const SAMPLE_DECKS: PublishedDeck[] = ROWS.map((r) => ({
  id: r.id,
  game: 'cryptid-clash' as const,
  name: r.name,
  creator: r.creator,
  code: r.code,
  cardCount: r.cardCount,
  auras: r.auras,
  createdAt: day(r.day),
  updatedAt: day(r.updatedDay),
  remixedFrom: r.remixedFrom,
  remixedFromName: r.remixedFromName,
})).reverse(); 
