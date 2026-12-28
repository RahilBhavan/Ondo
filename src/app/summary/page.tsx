import release from '../../../public/research/release.json';
const billions = (n: number) => (n < 0 ? '−' : '+') + '$' + (Math.abs(n)/1e9).toFixed(2) + 'B';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Figure1, Figure2 } from '@/components/issuance/IssuanceFigures';
import { TotalsTable } from '@/components/issuance/TotalsTable';
import { chainShares, eventWindow, issuanceSummary, totals, zDuring } from '@/lib/issuance';
import { formatTrillions, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';

export const metadata: Metadata = {
  title: 'Stablecoin and Treasury-fund issuance around Fed rate cuts',
  description: 'One-page summary: about $1 trillion of mints and redemptions across five issuers on Ethereum (Circle CCTP transfers excluded), by chain and around rate cuts.',
};

const sd = (v: number | null) => (v === null ? 'n/a' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}σ`);
const perWeek = (v: number | null) => (v === null ? 'n/a' : `${formatUsdCompact(v)} a week`);

export default function SummaryPage() {
  const s = issuanceSummary();
  const r = s.episodeResults;
  const [e1, e2] = s.episodes;
  const usdc = chainShares('USDC');
  const usdt = chainShares('USDT');
  const july = eventWindow('USDC', '2025-07-18');
  const share = (c: { chains: { chain: string; share: number }[] }, name: string) => Math.round((c.chains.find((x) => x.chain === name)?.share ?? 0) * 100);

  return (
    <div className="min-h-screen bg-[var(--canvas-soft)] py-6 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 11mm 12mm; } @media print { html, body { background: #fff !important; } .sheet { box-shadow: none !important; border: 0 !important; } .no-print { display: none !important; } }`}</style>
      <aside className="no-print mx-auto mb-3 max-w-[794px] px-2 text-xs text-[color:var(--mute)]">
        <a className="underline" href="/research/Ondo.pdf" download>Download the one-page research memo</a> ·{' '}
        <Link href="/issuance" className="text-[color:var(--link)] underline">Interactive version</Link>
      </aside>
      <main className="sheet mx-auto w-[794px] max-w-full border border-[color:var(--hairline)] bg-[var(--canvas)] px-4 sm:px-9 py-8 text-[10.5px] leading-[1.45] text-[color:var(--body)] shadow-[var(--elevation)] print:w-full print:p-0">
        <header className="border-b border-[color:var(--ink)] pb-3">
          <h1 className="text-[21px] font-semibold leading-[1.15] tracking-[-0.6px] text-[color:var(--ink)]">
            Ethereum issuance around two rate-cut cycles
          </h1>
          <p className="mt-1.5 text-[10px] text-[color:var(--mute)]">
            Rahil Bhavan · Historical snapshot · {formatWeek(s.asOf)} · Weekly mints and redemptions of USDC, USDT, PYUSD, BUIDL, OUSG and USDY, January 2023 through the week of {formatWeek(s.lastWeek)}
          </p>
        </header>

        <p className="mt-3 text-[11.5px] leading-[1.5] text-[color:var(--ink)]">
          <strong>Ethereum USDC net issuance was {billions(release.rawUsdc)} including bridges and {billions(release.adjustedUsdc)} excluding them.</strong>{' '}
          Across six assets, removing Circle CCTP leaves {formatTrillions(s.grossUsd)} of gross activity. Adjusted net is {billions(release.net)} with USDT and {billions(release.netExUsdt)} without it. In the Fed&apos;s two easing episodes the two largest stablecoins
          grew faster than their own norm in 2024 (USDC {sd(zDuring(r, 'USDC', 0))}, USDT {sd(zDuring(r, 'USDT', 0))}) while the Treasury-backed funds ran below theirs (BUIDL {sd(zDuring(r, 'BUIDL', 0))}, OUSG {sd(zDuring(r, 'OUSG', 0))}). 2025 only
          half repeated it: BUIDL fell further ({sd(zDuring(r, 'BUIDL', 1))}, lowest in this comparison) and USDT stayed above average ({sd(zDuring(r, 'USDT', 1))}), but USDC fell back to average and OUSG recovered. Moving the start one week later reverses the BUIDL ranking. Two episodes cannot establish cause. Gross activity cannot measure demand.
        </p>

        <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1">
          <p className="text-[10px] font-semibold text-[color:var(--ink)]">
            1. Cumulative net issuance since January 2023, each on its own scale. Shaded: easing episodes; ticks: cuts.
          </p>
          <Figure1 compact />
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] print:grid-cols-[1.2fr_1fr] gap-5">
          <div>
            <p className="text-[10px] font-semibold text-[color:var(--ink)]">
              2. Mean weekly net issuance before and during each easing episode, in standard deviations of the asset&apos;s own norm.
            </p>
            <Figure2 compact />
          </div>
          <div className="min-w-0 space-y-2.5">
            <div>
              <p className="mb-1 text-[10px] font-semibold text-[color:var(--ink)]">Mints and redemptions, Ethereum</p>
              <div role="region" aria-label="Asset totals" tabIndex={0} className="overflow-x-auto print:overflow-visible"><TotalsTable rows={totals()} compact /></div>
            </div>
            <p>
              <strong className="text-[color:var(--ink)]">Chains.</strong> USDC: {share(usdc, 'Ethereum')}% on Ethereum, {share(usdc, 'Hyperliquid L1')}% Hyperliquid, {share(usdc, 'Solana')}% Solana. USDT: {share(usdt, 'Tron')}% on Tron, {share(usdt, 'Ethereum')}% Ethereum.
              The rate comparison uses reported balances across chains. Ethereum logs omit Tron.
            </p>
            <p>
              <strong className="text-[color:var(--ink)]">Event timing.</strong> USDC averaged {perWeek(july.before)} before the July 2025 event week, {perWeek(july.after)} including that week and {perWeek(july.nextMonday)} starting the next Monday. The apparent slowdown reverses. All three windows span four weeks.
          </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5 border-t border-[color:var(--hairline)] pt-2.5 text-[9.5px] leading-[1.4] text-[color:var(--mute)]">
          <p>
            <strong className="text-[color:var(--body)]">Method.</strong> A mint is supply created, a redemption supply destroyed, from each token&apos;s Ethereum events (USDC Mint/Burn, USDT Issue/Redeem, PYUSD and BUIDL transfers and issues, OUSG
            and USDY InstantManager). Circle CCTP transfers ({formatUsdCompact(s.cctpBridgedUsd)}) and Paxos&apos;s mistaken 300 trillion PYUSD mint are excluded. Net issuance: change in reported circulating supply (DefiLlama) for the three stablecoins; Ethereum mints less
            redemptions for the funds. Easing episodes group FRED target cuts under 120 days apart: {e1.label} ({e1.bps} bp) and {e2.label} ({e2.bps} bp); compared with the 12 weeks before.
          </p>
          <p>
            <strong className="text-[color:var(--body)]">Limits.</strong> Only two episodes are available. Comparison windows overlap and other drivers moved together. Missing chain observations affect weekly balances. USDC accounts for {Math.round(s.usdcShareOfGross * 100)}% of gross volume. Trader identities are unknown. BUIDL mints include dividends. USDY starts December 2025. Data are dated snapshots; code and
            definitions at github.com/RahilBhavan/Ondo (docs/METHODOLOGY.md, Pillar 5).
          </p>
        </div>
      </main>
    </div>
  );
}
