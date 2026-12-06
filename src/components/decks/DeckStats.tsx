import { useMemo, useState, type ReactNode } from 'react';
import { auraIcon, auraLabel, type CcCard, type CcData } from '@/lib/cryptidClash';
import type { Deck } from '@/lib/deckCode';
import { KIND_NAMES } from '@/lib/deckRules';
import { CURVE_TOP, ODDS_TURNS, deckStats, oddsByTurn, unmetAuras, type DeckStats as Stats } from '@/lib/deckStats';
import { DECK_HEADING } from './deckParts';

const BAR = 'bg-gold-500';

function auraName(aura: string): string {
  return aura === 'multi' ? 'Two auras' : auraLabel(aura);
}

function AuraIcon({ aura, size = 16 }: { aura: string; size?: number }) {
  if (aura === 'multi') return <span className="inline-block shrink-0 text-center text-[11px] font-bold text-gold-300" style={{ width: size }}>2+</span>;
  return <img src={auraIcon(aura)} alt="" width={size} height={size} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className={DECK_HEADING}>{title}</h3>
        {aside && <span className="text-[11px] text-gray-400">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Figure({ value, of, label }: { value: ReactNode; of?: number; label: string }) {
  return (
    <div className="min-w-0">
      <div className="font-title text-[22px] leading-none text-white tabular-nums whitespace-nowrap">
        {value}
        {of !== undefined && <span className="ml-1 font-sans text-[13px] text-gray-400">/ {of}</span>}
      </div>
      <div className="mt-1.5 text-[11px] leading-tight text-gray-400">{label}</div>
    </div>
  );
}

const BAR_LIST = 'list-none m-0 p-0 grid grid-cols-[max-content_1fr_auto] gap-x-3 gap-y-1.5';

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

function BarRow({ label, icon, n, max, of }: { label: string; icon?: ReactNode; n: number; max: number; of: number }) {
  return (
    <li className="col-span-3 grid grid-cols-subgrid items-center text-[13px]">
      <span className="flex items-center gap-1.5 min-w-0 text-body-text">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span className="h-2 bg-navy-600/70 overflow-hidden">
        <span className={`block h-full ${BAR}`} style={{ width: `${max ? (n / max) * 100 : 0}%` }} />
      </span>
      <span className="text-right tabular-nums text-gray-200">
        {n} <span className="text-gray-500 text-[11px]">{pct(n, of)}%</span>
      </span>
    </li>
  );
}

function Curve({ stats }: { stats: Stats }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...stats.curve.map((b) => b.n));
  const H = 96;
  const shown = hover === null ? null : stats.curve[hover];
  return (
    <div className="relative">
      <div className="grid grid-cols-8 gap-1.5 items-end" style={{ height: H + 18 }} onPointerLeave={() => setHover(null)}>
        {stats.curve.map((b, i) => (
          <button
            key={b.cost}
            type="button"
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-label={`Cost ${b.cost === CURVE_TOP ? `${CURVE_TOP} or more` : b.cost}: ${b.n} ${b.n === 1 ? 'card' : 'cards'}`}
            className="h-full flex flex-col justify-end items-center gap-1 cursor-default focus-visible:outline-none group"
          >
            <span className="text-[11px] tabular-nums text-gray-300 leading-none">{b.n > 0 ? b.n : ''}</span>
            <span
              className={`w-full max-w-7 ${BAR} transition-[filter] ${hover === i ? 'brightness-125' : ''}`}
              style={{ height: b.n > 0 ? Math.max(3, (b.n / max) * H) : 0 }}
            />
          </button>
        ))}
      </div>
      <div className="grid grid-cols-8 gap-1.5 border-t border-navy-600 pt-1">
        {stats.curve.map((b) => (
          <span key={b.cost} className="text-center text-[11px] text-gray-400 tabular-nums">
            {b.cost === CURVE_TOP ? `${CURVE_TOP}+` : b.cost}
          </span>
        ))}
      </div>
      {shown && shown.n > 0 && (
        <div
          role="tooltip"
          className="absolute z-10 top-0 pointer-events-none bg-navy-950 border border-gold-600 px-2.5 py-1.5 text-xs shadow-[0_8px_20px_rgba(0,0,0,.5)] whitespace-nowrap"
          style={hover! < 4 ? { left: `${(hover! / 8) * 100 + 8}%` } : { right: `${((7 - hover!) / 8) * 100 + 8}%` }}
        >
          <div className="text-white font-bold mb-1">
            Cost {shown.cost === CURVE_TOP ? `${CURVE_TOP}+` : shown.cost}: {shown.n} {shown.n === 1 ? 'card' : 'cards'}
          </div>
          {Object.entries(shown.byAura)
            .sort((a, b) => b[1] - a[1])
            .map(([aura, n]) => (
              <div key={aura} className="flex items-center gap-1.5 text-gray-300">
                <AuraIcon aura={aura} size={14} />
                {auraName(aura)} <span className="ml-auto pl-3 tabular-nums text-white">{n}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function Balance({ stats }: { stats: Stats }) {
  const unmet = new Set(unmetAuras(stats));
  return (
    <table className="w-full text-[13px] border-collapse">
      <thead>
        <tr className="text-[11px] text-gray-400 text-right">
          <th className="text-left font-normal pb-1 px-2">Aura</th>
          <th className="font-normal pb-1 px-2" title="Aura symbols in the costs of the deck's cards">In costs</th>
          <th className="font-normal pb-1 px-2" title="Aura cards that make it">Aura cards</th>
        </tr>
      </thead>
      <tbody className="[&>tr:nth-child(odd)]:bg-white/[.035]">
        {stats.balance.map((b) => (
          <tr key={b.aura} className="text-right tabular-nums">
            <td className="text-left py-1 px-2">
              <span className="flex items-center gap-1.5 text-body-text">
                <AuraIcon aura={b.aura} />
                {b.aura === 'neutral' ? 'Neutral (any)' : auraLabel(b.aura)}
              </span>
            </td>
            <td className="px-2 text-gray-200">{b.demand || <span className="text-gray-600">0</span>}</td>
            <td className={`px-2 ${unmet.has(b.aura) ? 'text-crimson-300 font-bold' : 'text-gray-200'}`}>
              {b.aura === 'neutral' ? <span className="text-gray-600">any</span> : b.supply}
            </td>
          </tr>
        ))}
        {stats.anySupply > 0 && (
          <tr className="text-right tabular-nums">
            <td className="text-left py-1 px-2">
              <span className="flex items-center gap-1.5 text-body-text">
                <AuraIcon aura="special" />
                Special (pays any)
              </span>
            </td>
            <td className="px-2 text-gray-600">-</td>
            <td className="px-2 text-gray-200">{stats.anySupply}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

interface OddsRow {
  key: string;
  label: ReactNode;
  hits: number;
  atLeast: number;
}

const TURN_LABELS = ['Hand', ...Array.from({ length: ODDS_TURNS }, (_, i) => `T${i + 1}`)];

function Odds({ deck, cards, stats, wide = false }: { deck: Deck; cards: CcCard[]; stats: Stats; wide?: boolean }) {
  const cheap = useMemo(() => {
    const byId = new Map(cards.map((c) => [c.id, c]));
    return deck.lines.reduce((s, l) => {
      const c = byId.get(l.card);
      return c && c.type === 'beastie' && c.total_cost <= 2 ? s + l.count : s;
    }, 0);
  }, [deck, cards]);

  const rows: OddsRow[] = [
    ...stats.balance
      .filter((b) => b.aura !== 'neutral' && (b.supply > 0 || b.demand > 0))
      .map((b) => ({
        key: `aura:${b.aura}`,
        label: (
          <>
            <AuraIcon aura={b.aura} size={14} /> 1+ {auraLabel(b.aura)} Aura
          </>
        ),
        hits: b.supply + stats.anySupply,
        atLeast: 1,
      })),
    { key: 'auras2', label: '2+ Aura cards', hits: stats.auras, atLeast: 2 },
    { key: 'cheap', label: '1+ Beastie, cost 0-2', hits: cheap, atLeast: 1 },
  ];

  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="text-[13px] border-collapse" title="Percent chance before any mulligan: 7 cards in the opening hand, then one drawn every turn, the first included">
        <thead>
          <tr className="text-[11px] text-gray-400">
            <th className="text-left font-normal pb-1 pl-2 pr-3">Draw at least</th>
            {TURN_LABELS.map((t) => (
              <th key={t} className={`font-normal text-center pb-1 ${wide ? 'w-9 sm:w-11' : 'w-9'}`}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr:nth-child(odd)]:bg-white/[.035]">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="text-left py-1 pl-2 pr-3">
                <span className="flex items-center gap-1 text-body-text leading-tight">{r.label}</span>
              </td>
              {oddsByTurn(stats.cards, r.hits, r.atLeast).map((p, i) => (
                <td
                  key={i}
                  className={`text-center tabular-nums py-1 ${p >= 0.9 ? 'text-gold-300 font-bold' : p >= 0.5 ? 'text-white' : 'text-gray-500'}`}
                  title={`${TURN_LABELS[i] === 'Hand' ? 'In the opening hand' : `By turn ${i}`}: ${(p * 100).toFixed(1)}%`}
                >
                  {p >= 0.995 && p < 1 ? '>99' : Math.round(p * 100)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DeckStats({ data, deck, columns = false }: { data: CcData; deck: Deck; columns?: boolean }) {
  const stats = useMemo(() => deckStats(deck, data.cards), [deck, data.cards]);
  if (stats.cards === 0) return <p className="m-0 py-6 text-center text-sm text-gray-400">Add cards to see the deck's stats.</p>;
  const unmet = unmetAuras(stats);
  const maxType = Math.max(...stats.types.map((t) => t.n));
  const maxAura = Math.max(...stats.cardAuras.map((a) => a.n), 0);
  const maxRarity = Math.max(...stats.rarity.map((r) => r.n));
  const castN = stats.cardAuras.reduce((t, a) => t + a.n, 0);
  const multiNote = stats.cardAuras.some((a) => a.aura === 'multi');

  const headline = (
    <div className={`grid grid-cols-3 gap-x-4 gap-y-4 ${columns ? 'sm:grid-cols-5' : ''}`}>
      <Figure value={stats.auras} of={stats.cards} label="Aura cards" />
      <Figure value={stats.beasties} of={stats.cards} label="Beasties" />
      <Figure value={stats.avgCost.toFixed(2)} label="Avg. cost" />
      {stats.beasties > 0 && <Figure value={stats.avgAttack.toFixed(1)} label="Avg. attack" />}
      {stats.beasties > 0 && <Figure value={stats.avgLp.toFixed(1)} label="Avg. LP" />}
    </div>
  );

  const warning = unmet.length > 0 && (
    <p role="status" className="m-0 flex items-start gap-2.5 border border-crimson-400/70 px-3 py-2 text-[13px] text-crimson-300">
      <span className="flex shrink-0 gap-1 pt-px">
        {unmet.map((a) => (
          <AuraIcon key={a} aura={a} />
        ))}
      </span>
      <span>
        No Aura card makes {unmet.map(auraLabel).join(' or ')}, which the deck's costs ask for. Add {unmet.length === 1 ? 'that Aura' : 'those Auras'} or a Special Aura.
      </span>
    </p>
  );

  const play = (
    <>
      <Section title="Cost curve" aside="Aura and Terra left out">
        <Curve stats={stats} />
      </Section>
      <Section title="Aura balance">
        <Balance stats={stats} />
      </Section>
      {stats.cardAuras.length > 0 && (
        <Section title="Card auras" aside={multiNote ? 'by cost type' : undefined}>
          <ul className={BAR_LIST}>
            {stats.cardAuras.map((a) => (
              <BarRow key={a.aura} label={auraName(a.aura)} icon={<AuraIcon aura={a.aura} />} n={a.n} max={maxAura} of={castN} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );

  const odds = (
    <Section title="Draw odds">
      <Odds deck={deck} cards={data.cards} stats={stats} wide={columns} />
    </Section>
  );

  const makeup = (
    <>
      <Section title="Types">
        <ul className={BAR_LIST}>
          {stats.types.map((t) => (
            <BarRow key={t.type} label={KIND_NAMES[t.type][1]} n={t.n} max={maxType} of={stats.cards} />
          ))}
        </ul>
      </Section>


      {stats.traits.length > 0 && (
        <Section title="Traits">
          <ul className="list-none m-0 p-0 flex flex-wrap gap-1.5">
            {stats.traits.map((t) => (
              <li key={t.trait} className="bg-navy-800 border border-navy-600 px-2 py-0.5 text-xs text-body-text">
                {t.trait} <span className="tabular-nums text-gold-300 font-bold">{t.n}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Rarity">
        <ul className={BAR_LIST}>
          {stats.rarity.map((r) => (
            <BarRow key={r.rarity} label={r.rarity.charAt(0).toUpperCase() + r.rarity.slice(1)} n={r.n} max={maxRarity} of={stats.cards} />
          ))}
        </ul>
      </Section>
    </>
  );

  if (!columns)
    return (
      <div className="flex flex-col gap-6 font-sans">
        {headline}
        {warning}
        {play}
        {odds}
        {makeup}
      </div>
    );
  return (
    <div className="flex flex-col gap-8 font-sans">
      {headline}
      {warning}
      <div className="grid gap-8 sm:grid-cols-2 sm:gap-x-12 items-start">
        <div className="flex flex-col gap-8 min-w-0">{play}</div>
        <div className="flex flex-col gap-8 min-w-0">{makeup}</div>
      </div>
      <div className="pb-4">{odds}</div>
    </div>
  );
}
