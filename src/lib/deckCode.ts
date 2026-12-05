export const DECK_CODE_PREFIX = 'CC1-';
export const DECK_CODE_VERSION = 1;
export const DECK_NAME_MAX = 32;

export interface DeckLine {
  card: string;
  art: number; // 0: the default illustration
  count: number;
}

export interface Deck {
  name: string;
  lines: DeckLine[];
  trinkets: string[];
}

export interface CodeTable {
  version: number;
  cards: Record<string, number>;
  trinkets: Record<string, number>;
}

export type DeckCodeError = 'not-a-code' | 'damaged' | 'newer-version';
export type DeckCodeResult = { deck: Deck } | { error: DeckCodeError };

export function deckCodeReason(error: DeckCodeError): string {
  switch (error) {
    case 'not-a-code':
      return 'That is not a deck code';
    case 'damaged':
      return 'The code is cut off or mistyped';
    case 'newer-version':
      return 'The code was made by a newer version of the game';
  }
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function pushVarint(to: number[], value: number): void {
  let v = value < 0 ? 0 : Math.floor(value);
  while (v >= 0x80) {
    to.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  to.push(v);
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += ALPHABET[a >> 2] + ALPHABET[((a & 3) << 4) | (b >> 4)];
    if (i + 1 < bytes.length) out += ALPHABET[((b & 15) << 2) | (c >> 6)];
    if (i + 2 < bytes.length) out += ALPHABET[c & 63];
  }
  return out;
}

function fromBase64Url(text: string): number[] | null {
  if (text.length % 4 === 1) return null;
  const out: number[] = [];
  let bits = 0;
  let have = 0;
  for (const ch of text) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    bits = (bits << 6) | v;
    have += 6;
    if (have >= 8) {
      have -= 8;
      out.push((bits >> have) & 0xff);
      bits &= (1 << have) - 1;
    }
  }
  return out;
}

export function wrapRecord(body: number[]): string {
  let check = 0;
  for (const b of body) check ^= b;
  return DECK_CODE_PREFIX + toBase64Url([...body, check]);
}

export function cutDeckName(name: string): string {
  let cut = (name ?? '').slice(0, DECK_NAME_MAX);
  if (cut.length > 0) {
    const last = cut.charCodeAt(cut.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) cut = cut.slice(0, -1);
  }
  return cut;
}

export function cleanDeckName(name: string): string {
  return cutDeckName((name ?? '').trim());
}

export function writeDeckCode(deck: Deck, table: CodeTable): string {
  const body: number[] = [DECK_CODE_VERSION];
  const nameBytes = new TextEncoder().encode(cutDeckName(deck.name));
  pushVarint(body, nameBytes.length);
  for (const b of nameBytes) body.push(b);

  const lines = new Map<number, number>();
  for (const line of deck.lines) {
    const number = table.cards[line.card] ?? 0;
    if (number <= 0 || line.count <= 0) continue;
    const key = number * 256 + clamp(Math.floor(line.art), 0, 255);
    lines.set(key, (lines.get(key) ?? 0) + line.count);
  }
  const keys = [...lines.keys()].sort((a, b) => a - b);
  pushVarint(body, keys.length);
  for (const key of keys) {
    pushVarint(body, Math.floor(key / 256));
    body.push(key % 256);
    body.push(clamp(lines.get(key)!, 1, 255));
  }

  const trinkets = [...new Set(deck.trinkets.map((id) => table.trinkets[id] ?? 0).filter((n) => n > 0))].sort((a, b) => a - b);
  body.push(clamp(trinkets.length, 0, 255));
  for (const number of trinkets) pushVarint(body, number);
  return wrapRecord(body);
}

export function readDeckCode(code: string, table: CodeTable): DeckCodeResult {
  const text = (code ?? '').replace(/^[ \t\r\n\u00A0]+|[ \t\r\n\u00A0]+$/g, '').replace(/[.,]+$/, '').replace(/[ \t\r\n\u00A0]+$/, '');
  if (!text.startsWith(DECK_CODE_PREFIX)) return { error: 'not-a-code' };
  const bodyText = text.slice(DECK_CODE_PREFIX.length);
  const record = fromBase64Url(bodyText);
  if (!record || record.length < 5) return { error: 'damaged' };
  if (toBase64Url(record) !== bodyText) return { error: 'damaged' };
  if (record[0] !== DECK_CODE_VERSION) return { error: 'newer-version' };
  const end = record.length - 1;
  let check = 0;
  for (let i = 0; i < end; i++) check ^= record[i];
  if (check !== record[end]) return { error: 'damaged' };

  let at = 1;
  const varint = (): number | null => {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      if (at >= end) return null;
      const b = record[at++];
      value += (b & 0x7f) * 2 ** shift;
      if ((b & 0x80) === 0) return value <= 0x7fffffff ? value : null;
    }
    return null;
  };
  const cardIds = new Map<number, string>(Object.entries(table.cards).map(([id, n]) => [n, id]));
  const trinketIds = new Map<number, string>(Object.entries(table.trinkets).map(([id, n]) => [n, id]));

  const deck: Deck = { name: '', lines: [], trinkets: [] };
  const nameLen = varint();
  if (nameLen === null || at + nameLen > end) return { error: 'damaged' };
  deck.name = new TextDecoder('utf-8', { ignoreBOM: true }).decode(new Uint8Array(record.slice(at, at + nameLen)));
  at += nameLen;

  const lineCount = varint();
  if (lineCount === null) return { error: 'damaged' };
  let unknown = false;
  for (let i = 0; i < lineCount; i++) {
    const number = varint();
    if (number === null || at + 2 > end) return { error: 'damaged' };
    const art = record[at++];
    const count = record[at++];
    const id = cardIds.get(number);
    if (id === undefined) {
      unknown = true;
      continue;
    }
    deck.lines.push({ card: id, art, count });
  }
  if (at >= end) return { error: 'damaged' };
  const trinketCount = record[at++];
  for (let i = 0; i < trinketCount; i++) {
    const number = varint();
    if (number === null) return { error: 'damaged' };
    const id = trinketIds.get(number);
    if (id === undefined) {
      unknown = true;
      continue;
    }
    deck.trinkets.push(id);
  }
  if (at !== end) return { error: 'damaged' };
  if (unknown) return { error: 'newer-version' };
  return { deck };
}
