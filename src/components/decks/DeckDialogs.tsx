import { useState, type ReactNode } from 'react';
import { faceUrl, trinketUrl, type CcCard, type CcData } from '@/lib/cryptidClash';
import { cleanDeckName, deckCodeReason, readDeckCode, DECK_NAME_MAX, type Deck } from '@/lib/deckCode';
import { CardBackBackdrop } from '@/components/CardBackBackdrop';
import { CREATOR_MAX } from '@/lib/deckRecord';
import { countOf, whyNot, whyNotTrinket } from '@/lib/deckRules';
import { CardRules, CardStepper } from './CardTile';
import { useEscape } from './deckUi';

function Modal({ label, onClose, backdrop, className, children }: { label: string; onClose: () => void; backdrop: string; className: string; children: ReactNode }) {
  useEscape(onClose);
  return (
    <div className={`fixed inset-0 z-30 flex items-center justify-center p-4 ${backdrop}`} onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} className={className}>
        {children}
      </div>
    </div>
  );
}

export function Dialog({ title, titleExtra, onClose, children, wide = false }: { title: string; titleExtra?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Modal
      label={title}
      onClose={onClose}
      backdrop="bg-navy-990/85"
      className={`bg-panel-v border border-gold-600 w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[88vh] overflow-y-auto p-5 font-body`}
    >
      <div className="flex items-center gap-2.5 mb-3">
        {titleExtra}
        <h2 className="font-title font-normal text-lg text-gold-400 m-0 flex-1 uppercase tracking-[.06em]">{title}</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-white cursor-pointer text-2xl leading-none w-9 h-9" aria-label="Close">
          &times;
        </button>
      </div>
      {children}
    </Modal>
  );
}

export function ZoomDialog({
  card, art, onClose, edit,
}: {
  card: CcCard;
  art: number;
  onClose: () => void;
  edit?: { deck: Deck; onAdd: (card: CcCard, art: number) => void; onRemove: (card: CcCard, art: number) => void };
}) {
  const why = edit ? whyNot(edit.deck, card, art) : null;
  return (
    <Modal
      label={card.name}
      onClose={onClose}
      backdrop="bg-navy-990/90"
      className="flex flex-col md:flex-row gap-4 md:gap-6 max-h-[92vh] max-w-4xl w-full overflow-y-auto md:overflow-visible font-body"
    >
      <img src={faceUrl(card.id, art, 480)} alt={card.name} width={480} height={672} className="self-center md:self-start w-auto h-auto max-h-[52vh] md:max-h-[88vh] max-w-full md:max-w-104 rounded-xl shrink-0" />
      <div className="min-w-0 flex-1 bg-panel-v border border-navy-600 p-4 md:p-5 md:self-start md:max-h-[88vh] md:overflow-y-auto">
        <div className="flex items-start gap-3 mb-3">
          <h2 className="font-title font-normal text-xl leading-tight text-white m-0 flex-1 uppercase tracking-[.04em]">{card.name}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white cursor-pointer text-2xl leading-none w-9 h-9 -mt-1 -mr-2" aria-label="Close">
            &times;
          </button>
        </div>
        <div className="text-[17px]">
          <CardRules card={card} named />
        </div>
        <p className="m-0 mt-4 font-sans text-xs text-gray-400">
          {card.limit > 0 ? `Spellbook Limit ${card.limit}` : 'No Spellbook Limit'}
          {art > 0 ? ` · Alternate art ${art}` : ''}
        </p>
        {edit && (
          <div className="mt-3 pt-3 border-t border-navy-700 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <CardStepper card={card} art={art} count={countOf(edit.deck, card.id, art)} total={countOf(edit.deck, card.id)} whyNot={why} onAdd={edit.onAdd} onRemove={edit.onRemove} />
            <span className="font-sans text-xs text-gray-400">{why ?? 'In your deck'}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function ImportDialog({ data, replacing, onImport, onClose }: { data: CcData; replacing: number; onImport: (deck: Deck) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = () => {
    const read = readDeckCode(text, data.table);
    if ('error' in read) setError(deckCodeReason(read.error));
    else onImport(read.deck);
  };
  return (
    <Dialog title="Import a deck code" onClose={onClose}>
      <p className="m-0 mb-2 text-[15px] text-gray-300">Paste a code from Cryptid Clash or from this page. It starts with CC1-.</p>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError('');
        }}
        rows={4}
        spellCheck={false}
        placeholder="CC1-..."
        className="input-plain w-full font-mono text-sm px-2 py-1.5 break-all"
      />
      {error && <p className="m-0 mt-1.5 text-sm text-crimson-300">{error}</p>}
      {replacing > 0 && <p className="m-0 mt-1.5 text-sm text-gold-500">This replaces the {replacing} {replacing === 1 ? 'card' : 'cards'} in your deck.</p>}
      <div className="mt-4 flex justify-end gap-2.5">
        <button onClick={onClose} className="btn-tertiary font-title uppercase text-xs tracking-[.07em] px-4 py-2.25">
          Cancel
        </button>
        <button onClick={submit} disabled={!text.trim()} className="btn-gold font-title uppercase text-xs tracking-[.07em] px-4 py-2.25">
          Import
        </button>
      </div>
    </Dialog>
  );
}

export function TrinketDialog({ data, deck, onPick, onClose }: { data: CcData; deck: Deck; onPick: (id: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Add a Trinket" onClose={onClose} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {data.trinkets.map((t) => {
          const why = whyNotTrinket(deck, t.id);
          return (
            <button
              key={t.id}
              disabled={why !== null}
              onClick={() => onPick(t.id)}
              className="flex items-center gap-2.5 text-left p-2 bg-navy-800 border border-navy-600 hover:border-gold-500 cursor-pointer disabled:opacity-45 disabled:cursor-default disabled:hover:border-navy-600"
            >
              {t.picture ? <img src={trinketUrl(t.id)} alt="" loading="lazy" width={64} height={64} className="w-16 h-16 object-contain shrink-0" /> : <span className="w-16 h-16 shrink-0" />}
              <span className="min-w-0">
                <span className="block text-white text-[15px] font-bold">{t.name}</span>
                <span className="block text-gray-400 text-[13px] leading-snug">{why ?? t.text}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}

const PUBLISH_DIALOG = 'oz-panel-in relative bg-navy-900 bg-panel-v max-w-140 w-full mx-4 border border-gold-600 shadow-[0_28px_70px_rgba(0,0,0,.65)] font-body';
const PUBLISH_LABEL = 'font-title text-[11px] text-gold-400 uppercase tracking-[.16em]';
const PUBLISH_INPUT = 'w-full bg-navy-950 text-white text-[15px] px-3 py-2.5';

export function PublishDialog({
  name, creator, updating, busy, error, onName, onCreator, onPublish, onClose,
}: {
  name: string;
  creator: string;
  updating: boolean;
  busy: boolean;
  error: string;
  onName: (name: string) => void;
  onCreator: (creator: string) => void;
  onPublish: () => void;
  onClose: () => void;
}) {
  const close = () => {
    if (!busy) onClose();
  };
  useEscape(close);
  const named = cleanDeckName(name) !== '';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="oz-fade-in absolute inset-0 pointer-events-none">
        <CardBackBackdrop opacity={0.09} />
      </div>
      <div role="dialog" aria-modal="true" aria-label={updating ? 'Update deck' : 'Publish deck'} className={PUBLISH_DIALOG}>
        <button onClick={close} className="absolute top-2 right-2.5 w-7.5 h-7.5 flex items-center justify-center text-gold-400 hover:text-gold-100 transition-colors text-[22px] leading-none" aria-label="Close">
          &times;
        </button>
        <div className="pt-5 px-6.5 pb-4 border-b border-navy-600">
          <h2 className="text-gold-gradient font-title font-normal text-2xl m-0 mr-8.5">{updating ? 'Update Deck' : 'Publish Deck'}</h2>
        </div>
        <div className="pt-5.5 px-6.5 pb-6 flex flex-col gap-5.5">
          <label className="flex flex-col gap-1.5">
            <span className={PUBLISH_LABEL}>Deck name</span>
            <input autoFocus value={name} maxLength={DECK_NAME_MAX} onChange={(e) => onName(e.target.value)} placeholder="Name your deck" className={PUBLISH_INPUT} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={PUBLISH_LABEL}>Created by (optional)</span>
            <input value={creator} maxLength={CREATOR_MAX} onChange={(e) => onCreator(e.target.value)} placeholder="Nickname" className={PUBLISH_INPUT} />
          </label>
          {error && <div className="text-crimson-300 text-sm">{error}</div>}
        </div>
        <div className="flex items-center justify-end px-6.5 py-4 border-t border-navy-600 bg-navy-950">
          <button onClick={onPublish} disabled={busy || !named} title={named ? undefined : 'Name your deck'} className="btn-primary px-7.5 py-3 text-[13px]">
            {busy ? (updating ? 'Updating...' : 'Publishing...') : updating ? 'Update' : 'Publish'}
          </button>
        </div>
      </div>
    </div>
  );
}
