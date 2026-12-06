import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CcCard, CcData } from '@/lib/cryptidClash';
import { cleanDeckName, deckCodeReason, readDeckCode, writeDeckCode, type Deck } from '@/lib/deckCode';
import { fetchDeck, publishDeck, NoOwnerError } from '@/lib/deckService';
import { publishPlan } from '@/lib/deckRecord';
import { getCurrentUid } from '@/lib/auth';
import { addCard, addTrinket, aurasOf, cardsProblem, fitToRules, isBlank, problem, removeCard, removeTrinket, total } from '@/lib/deckRules';
import { useDeckStore } from './useDeckStore';
import { copyText, useCcData } from './useCcData';
import { DecksShell, LoadState } from './DecksShell';
import { PanelTabs } from './deckParts';
import { CardPool } from './CardPool';
import { DeckList } from './DeckList';
import { DeckStats } from './DeckStats';
import { ImportDialog, PublishDialog, TrinketDialog, ZoomDialog } from './DeckDialogs';
import { DANGER_LINK, HINT, SECTION_BUTTON } from '@/components/card-editor/editorStyles';
import { ACTION, useFlash } from './deckUi';

export function DeckBuilderPage() {
  const { data, error, retry } = useCcData();
  const [side, setSide] = useState<HTMLElement | null>(null);
  return (
    <DecksShell sideRef={setSide}>
      {data ? <Builder data={data} side={side} /> : <LoadState error={error} retry={retry} />}
    </DecksShell>
  );
}

const WIDE = '(min-width: 1024px)';
const isWide = () => window.matchMedia(WIDE).matches;
function watchWide(changed: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener('change', changed);
  return () => mq.removeEventListener('change', changed);
}

function Builder({ data, side }: { data: CcData; side: HTMLElement | null }) {
  const { deck, creator, editing, remixOf, notes, setDeck, setCreator, setNotes, detach, published, reset } = useDeckStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const wide = useSyncExternalStore(watchWide, isWide, () => true);
  const [view, setView] = useState<'cards' | 'deck' | 'stats'>('cards');
  const [sideTab, setSideTab] = useState<'deck' | 'stats'>('deck'); // the desktop panel's tab
  const tab = wide ? sideTab : view === 'stats' ? 'stats' : 'deck';
  const [zoom, setZoom] = useState<{ card: CcCard; art: number } | null>(null);
  const [dialog, setDialog] = useState<'import' | 'trinket' | 'publish' | null>(null);
  const [linked, setLinked] = useState<Deck | null>(null); // a deck that came in the link
  const [flash, say] = useFlash();
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [publishError, setPublishError] = useState('');

  const trinketIds = useMemo(() => data.trinkets.map((t) => t.id), [data.trinkets]);
  const count = total(deck);
  const why = useMemo(() => problem(deck, data.cards), [deck, data.cards]);
  const whyNotPublish = useMemo(() => cardsProblem(deck, data.cards), [deck, data.cards]);
  const code = useMemo(() => (why === null ? writeDeckCode({ ...deck, name: cleanDeckName(deck.name) }, data.table) : ''), [why, deck, data.table]);
  const noCode = why !== null ? `No code yet: ${why.charAt(0).toLowerCase()}${why.slice(1)}` : undefined;

  const take = useCallback(
    (incoming: Deck) => {
      const fit = fitToRules(incoming, data.cards, trinketIds);
      setDeck(fit.deck);
      setNotes(fit.notes);
      setLinked(null);
      setDialog(null);
      setView('deck');
    },
    [data.cards, trinketIds, setDeck, setNotes],
  );

  const linkCode = params.get('code');
  useEffect(() => {
    if (!linkCode) return;
    const read = readDeckCode(linkCode, data.table);
    const current = useDeckStore.getState().deck;
    if ('error' in read) setNotes([`The link's deck could not be read: ${deckCodeReason(read.error).toLowerCase()}.`]);
    else if (isBlank(current) || writeDeckCode(current, data.table) === writeDeckCode(read.deck, data.table)) take(read.deck);
    else setLinked(read.deck);
    setParams({}, { replace: true });
  }, [linkCode, data.table, take, setParams, setNotes]);

  const paste = async () => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      setDialog('import');
      return;
    }
    const read = readDeckCode(text, data.table);
    if ('error' in read) say(text.trim() ? `The clipboard holds no deck code: ${deckCodeReason(read.error).toLowerCase()}.` : 'The clipboard is empty: copy a deck code first.', true);
    else take(read.deck);
  };

  const [touched, setTouched] = useState<{ key: string; n: number } | null>(null);
  const touch = useCallback((card: CcCard, art: number) => setTouched((t) => ({ key: `${card.id}#${art}`, n: (t?.n ?? 0) + 1 })), []);
  const onAdd = useCallback(
    (card: CcCard, art: number) => {
      setDeck(addCard(useDeckStore.getState().deck, card, art));
      touch(card, art);
    },
    [setDeck, touch],
  );
  const onRemove = useCallback(
    (card: CcCard, art: number) => {
      setDeck(removeCard(useDeckStore.getState().deck, card.id, art));
      touch(card, art);
    },
    [setDeck, touch],
  );
  const onZoom = useCallback((card: CcCard, art: number) => setZoom({ card, art }), []);

  const publish = async () => {
    setBusy(true);
    setPublishError('');
    try {
      const existing = editing ? await fetchDeck(editing.id) : null;
      const plan = publishPlan(editing, existing, await getCurrentUid());
      if (plan === 'detached') {
        detach();
        setPublishError(`"${editing!.name}" can no longer be updated from this browser (this browser is no longer its owner). Publish again to make this a new deck.`);
        return;
      }
      const id = await publishDeck(
        { name: deck.name, creator, code, cardCount: count, auras: aurasOf(deck, data.cards) },
        { existing: plan === 'update' ? existing! : undefined, remixOf },
      );
      if (plan === 'new' && !import.meta.env.DEV) {
        fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deckId: id }),
        }).catch(() => {});
      }
      published({ id, name: cleanDeckName(deck.name) });
      setDialog(null);
      navigate('/decks');
    } catch (e) {
      console.warn('Publishing the deck failed:', e);
      setPublishError(
        e instanceof NoOwnerError
          ? 'The deck was not published: this browser blocked the sign-in that lets you change it later. Allow cookies and site data for this site, then try again.'
          : 'The deck could not be published. Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const deckPanel = (
    <div className="flex flex-col font-sans lg:h-full lg:min-h-0">
      <div className="px-4 pt-3.5 pb-3 flex flex-col gap-1.5 border-b border-navy-700">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-white m-0 lg:hidden">{tab === 'stats' ? 'Stats' : 'Deck'}</h2>
        <PanelTabs
          className="hidden lg:flex"
          label="Deck panel"
          tabs={[
            { id: 'deck', label: 'Deck' },
            { id: 'stats', label: 'Stats' },
          ]}
          value={sideTab}
          onChange={setSideTab}
        />
        {clearing ? (
          <span className="text-xs text-gray-400">
            Start an empty deck?{' '}
            <button
              className={`${DANGER_LINK} cursor-pointer`}
              onClick={() => {
                reset();
                setClearing(false);
              }}
            >
              Yes, clear it
            </button>{' '}
            <button className="text-xs text-gray-400 hover:text-white cursor-pointer" onClick={() => setClearing(false)}>
              Keep it
            </button>
          </span>
        ) : (
          <button
            disabled={!(count > 0 || deck.name || deck.trinkets.length > 0 || editing || remixOf)}
            onClick={() => setClearing(true)}
            className="px-3 py-1.5 text-xs text-gold-400 border border-navy-600 hover:text-crimson-400 hover:border-crimson-400/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default disabled:hover:text-gold-400 disabled:hover:border-navy-600"
          >
            Clear
          </button>
        )}
      </div>
      {editing && <p className={`m-0 ${HINT}`}>Editing your published deck "{editing.name}".</p>}
      </div>

      <div className={`px-4 py-4 lg:flex-1 lg:min-h-0 lg:overflow-y-auto ${tab === 'stats' ? 'bg-navy-900' : ''}`}>
      {tab === 'stats' ? (
        <DeckStats data={data} deck={deck} />
      ) : (
      <DeckList
        data={data}
        deck={deck}
        touched={touched}
        onName={(name) => setDeck({ ...deck, name })}
        onAdd={onAdd}
        onRemove={onRemove}
        onZoom={onZoom}
        onRemoveTrinket={(id) => setDeck(removeTrinket(deck, id))}
        onPickTrinket={() => setDialog('trinket')}
      />
      )}
      </div>

      <div className="px-4 pt-3.5 pb-4 flex flex-col gap-3 border-t border-navy-600 bg-navy-900">
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <button className={`${SECTION_BUTTON} cursor-pointer`} onClick={paste} title="Loads the deck code on your clipboard">
            Paste code
          </button>
          <button
            className={`${SECTION_BUTTON} cursor-pointer disabled:cursor-default`}
            disabled={!code}
            title={noCode}
            onClick={async () => ((await copyText(code)) ? say('Code copied') : say('The browser blocked copying.', true))}
          >
            Copy code
          </button>
        </div>
        {!code && <p className={`m-0 ${HINT}`}>{noCode}</p>}
        {flash && (
          <p className={`m-0 text-xs ${flash.bad ? 'text-crimson-300' : 'text-success-500'}`} role="status">
            {flash.text}
          </p>
        )}
      </div>

      <button
        className="btn-primary font-title uppercase text-xs tracking-[.09em] px-4 py-2.5 w-full"
        disabled={whyNotPublish !== null}
        title={whyNotPublish ?? undefined}
        onClick={() => {
          setPublishError('');
          setDialog('publish');
        }}
      >
        {editing ? 'Update published deck' : 'Publish deck'}
      </button>
      </div>
    </div>
  );

  return (
    <>
      {linked && (
        <div className="mb-4 border border-gold-600 bg-panel-v p-3.5 flex flex-wrap items-center gap-3 text-[15px]">
          <span className="flex-1 min-w-52">
            This link holds a deck{linked.name ? `, "${linked.name}"` : ''}. Loading it replaces the {count} {count === 1 ? 'card' : 'cards'} you are building with.
          </span>
          <button className="btn-gold font-title uppercase text-[11px] tracking-[.07em] px-3 py-2" onClick={() => take(linked)}>
            Load it
          </button>
          <button className={ACTION} onClick={() => setLinked(null)}>
            Keep mine
          </button>
        </div>
      )}
      {notes.length > 0 && (
        <div className="mb-4 border border-gold-600 bg-panel-v p-3.5 text-[15px]" role="status">
          <div className="flex items-start gap-3">
            <ul className="m-0 pl-5 flex-1 text-gold-300">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <button className="text-gray-400 hover:text-white cursor-pointer text-xl leading-none w-8 h-8" onClick={() => setNotes([])} aria-label="Dismiss">
              &times;
            </button>
          </div>
        </div>
      )}

      <div className="lg:hidden flex gap-1.5 mb-4 sticky top-(--site-header-shown) transition-[top] duration-200 z-5 bg-navy-950 py-2">
        {(['cards', 'deck', 'stats'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            aria-pressed={view === v}
            className={`flex-1 font-title font-normal text-xs tracking-[.07em] uppercase px-3 py-2.5 cursor-pointer ${view === v ? 'chip-selected' : 'chip-idle'}`}
          >
            {v === 'cards' ? 'Cards' : v === 'deck' ? `Deck (${count})` : 'Stats'}
          </button>
        ))}
      </div>

      <div className={view === 'cards' ? 'oz-fade-in lg:animate-none' : 'hidden lg:block'}>
        <CardPool data={data} deck={deck} onAdd={onAdd} onRemove={onRemove} onZoom={onZoom} />
      </div>
      {wide ? side && createPortal(deckPanel, side) : <div className={`bg-navy-900 bg-panel-v border border-navy-600 ${view === 'cards' ? 'hidden' : 'oz-fade-in'}`} key={view}>{deckPanel}</div>}

      {zoom && <ZoomDialog card={zoom.card} art={zoom.art} onClose={() => setZoom(null)} edit={{ deck, onAdd, onRemove }} />}
      {dialog === 'import' && <ImportDialog data={data} replacing={count} onImport={take} onClose={() => setDialog(null)} />}
      {dialog === 'trinket' && (
        <TrinketDialog
          data={data}
          deck={deck}
          onPick={(id) => {
            setDeck(addTrinket(deck, id));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'publish' && (
        <PublishDialog
          name={deck.name}
          creator={creator}
          updating={editing !== null}
          busy={busy}
          error={publishError}
          onName={(name) => setDeck({ ...useDeckStore.getState().deck, name })}
          onCreator={setCreator}
          onPublish={publish}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
