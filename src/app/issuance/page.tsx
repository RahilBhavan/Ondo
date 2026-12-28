import release from '../../../public/research/release.json';
const billions = (n: number) => (n < 0 ? '−' : '+') + '$' + (Math.abs(n)/1e9).toFixed(2) + 'B';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { ChainTable } from '@/components/issuance/ChainTable';
import { Figure1, Figure2 } from '@/components/issuance/IssuanceFigures';
import { TotalsTable } from '@/components/issuance/TotalsTable';
import { NEWS_EVENTS, PRE_WEEKS, TAIL_WEEKS, eventWindow, issuanceSummary, totals } from '@/lib/issuance';
import { formatTrillions, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';

export const metadata: Metadata = {
  title: 'USDC bridges and Ethereum issuance',
  description: 'Weekly mints and redemptions for USDC, USDT, PYUSD, BUIDL, OUSG and USDY, by chain and around Fed rate cuts.',
};

const LINKS = [
  { label: 'Ondo flows', href: '/flows' },
  { label: 'One-page summary', href: '/summary' },
  { label: 'Methodology', href: '#methodology' },
];

const h2 = 'text-2xl font-semibold tracking-[-0.96px] text-[color:var(--ink)]';
const cap = 'max-w-[720px] text-sm leading-relaxed text-[color:var(--mute)]';
const money = (v: number | null) => (v === null ? 'n/a' : formatUsdCompact(v));

export default function IssuancePage() {
  const s = issuanceSummary();
  return (
    <PageShell brand={{ label: 'Stablecoin flows', href: '/issuance' }} links={LINKS}>
      <section className="space-y-4 pt-10 md:pt-16">
        <h1 className="max-w-[880px] text-[32px] font-semibold leading-[1.15] tracking-[-1.28px] text-[color:var(--ink)] md:text-[48px] md:leading-[48px] md:tracking-[-2.4px]">
          USDC net issuance changes from {billions(release.rawUsdc)} to {billions(release.adjustedUsdc)} when you exclude bridges.
        </h1>
        <p className="max-w-[680px] text-lg text-[color:var(--body)]">
          Removing Circle’s cross-chain transfers leaves {formatTrillions(s.grossUsd)} of Ethereum mints and redemptions across six assets. Adjusted net totals {billions(release.net)} across six assets and {billions(release.netExUsdt)} without USDT. Neither measure identifies buyers or establishes demand.
        </p>
        <p className="flex flex-wrap items-center gap-4">
          <a className="study-link" href="/research/Ondo.pdf" download>One-page memo (PDF)</a>
          <a className="underline" href="/research/index.html#evidence">Study, reconciliation and data</a>
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[color:var(--mute)]">
          <DataSourceBadge source="historical" asOf={s.asOf} />
          <span>Historical · Jan 1, 2023 start · logs read {formatWeek(s.asOf)}, through the week of {formatWeek(s.lastWeek)}</span>
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="totals-heading">
        <h2 id="totals-heading" className={h2}>
          Mints and redemptions by asset
        </h2>
        <p className="text-sm sm:hidden">Scroll the table for net amounts and first weeks.</p>
        <div role="region" aria-label="Scroll asset totals" tabIndex={0} className="overflow-x-auto">
          <TotalsTable rows={totals()} />
        </div>
        <p className={cap}>
          Ethereum event logs. The total is {formatTrillions(s.grossUsd)} because Circle CCTP transfers ({formatUsdCompact(s.cctpBridgedUsd)} of USDC mints and burns) are excluded: moving USDC between chains is not
          issuance. Counting them gives {formatTrillions(s.grossWithCctpUsd)}. USDC is {Math.round(s.usdcShareOfGross * 100)}% of gross volume. After excluding CCTP, Ethereum redemptions exceeded mints for USDC while its all-chain supply grew.
          These totals cannot identify who traded or whether the same holders moved between chains.
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="fig1-heading">
        <h2 id="fig1-heading" className={h2}>
          Cumulative net issuance
        </h2>
        <Figure1 />
        <p className={cap}>Reported chains change over time. An absent balance can move the aggregate in both the missing week and the next. <a className="underline" href="/research/source/weekly.csv" download>Download weekly values and missing-chain flags (CSV)</a></p>
        <p className={cap}>
          Cumulative net issuance since January 2023 (since launch for later assets). Stablecoins: change in circulating supply across reporting chains. BUIDL, OUSG, USDY:
          Ethereum mints less redemptions. Each panel has its own dollar scale. Shaded: Fed easing episodes, from the first cut to {TAIL_WEEKS} weeks after the last. Ticks: each cut.
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="fig2-heading">
        <h2 id="fig2-heading" className={h2}>
          Around the rate cuts
        </h2>
        <div className="max-w-[720px]">
          <Figure2 />
        </div>
        <p className={cap}>
          Mean weekly net issuance in the {PRE_WEEKS} weeks before an easing episode (open dot) and during it (solid dot), in standard deviations of that asset&apos;s own weekly
          net issuance across the sample. Hover a dot for dollars. Two episodes, so this describes what happened and does not test a cause. USDY&apos;s InstantManager
          began in December 2025, after both episodes started.
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="chains-heading">
        <h2 id="chains-heading" className={h2}>
          Which chains
        </h2>
        <ChainTable />
        <p className={cap}>
          Circulating supply by chain, DefiLlama. Gross mints and redemptions above are Ethereum only, and balances cannot trace the destination of any flow. Ondo&apos;s
          13-chain split is on the <Link href="/" className="text-[color:var(--link)] underline">home page</Link>; BUIDL has no cited per-chain count.
        </p>
      </section>

      <section className="space-y-5" aria-labelledby="news-heading">
        <h2 id="news-heading" className={h2}>
          News events
        </h2>
        <div role="region" tabIndex={0} aria-label="News event comparisons" className="overflow-x-auto">
        <table className="w-full max-w-[880px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[color:var(--ink)] text-left text-xs text-[color:var(--mute)]">
              <th className="py-1.5 pr-4 font-medium">Event</th>
              <th className="py-1.5 pr-4 font-medium">Asset</th>
              <th className="py-1.5 pr-4 text-right font-medium">4 weeks before, per week</th>
              <th className="py-1.5 text-right font-medium">Including event week</th>
              <th className="pl-4 text-right">Starting next Monday</th>
            </tr>
          </thead>
          <tbody>
            {NEWS_EVENTS.flatMap((e) =>
              e.assets.map((a, i) => {
                const w = eventWindow(a, e.date);
                return (
                  <tr key={`${e.date}${a}`} className="border-b border-[color:var(--hairline)]">
                    <td className="py-2 pr-4 text-[color:var(--body)]">{i === 0 ? `${formatWeek(e.date)}: ${e.label}` : ''}</td>
                    <td className="py-2 pr-4 font-medium text-[color:var(--ink)]">{a}</td>
                    <td className="py-2 pr-4 text-right font-mono text-[13px] tabular-nums">{money(w.before)}</td>
                    <td className="py-2 text-right font-mono text-[13px] tabular-nums text-[color:var(--ink)]">{money(w.after)}</td>
                    <td className="pl-4 text-right font-mono text-[13px]">{money(w.nextMonday)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table></div>
        <p className={cap}>Mean weekly change in reported all-chain supply over four weeks. The final two windows overlap. USDC growth in July 2025 changes direction relative to the prior period when the event week is excluded.</p>
      </section>

      <section id="methodology" aria-labelledby="methodology-heading" className="scroll-mt-20 space-y-4">
        <h2 id="methodology-heading" className={h2}>
          Methodology
        </h2>
        <ul className="max-w-[760px] list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[color:var(--body)]">
          <li>
            A mint is supply created and a redemption is supply destroyed, read from each token&apos;s Ethereum events: USDC <code className="font-mono text-[13px]">Mint</code>/<code className="font-mono text-[13px]">Burn</code>, USDT{' '}
            <code className="font-mono text-[13px]">Issue</code>/<code className="font-mono text-[13px]">Redeem</code>, PYUSD <code className="font-mono text-[13px]">Transfer</code> from or to the zero address, BUIDL <code className="font-mono text-[13px]">Issue</code>/<code className="font-mono text-[13px]">Burn</code>, OUSG and USDY as on the flows page. Weeks start Monday 00:00 UTC.
          </li>
          <li>Circle CCTP mints and burns, and Paxos&apos;s mistaken 300 trillion PYUSD mint and burn on 2025-10-15, are excluded.</li>
          <li>Ethereum only. Tron holds about half of reported USDT supply. Ethereum logs omit Tron activity. The rate comparison uses circulating balances across reporting chains.</li>
          <li>BUIDL mints include dividends. The weekly data do not isolate subscriptions. Fed dates are effective dates from FRED.</li>
          <li>
            The historical snapshots retain their original collection dates. <a className="underline" href="/research/source/README.txt">Read the methods and data limits</a>.
          </li>
        </ul>
      </section>

      <footer className="border-t border-[color:var(--hairline)] py-8 text-sm text-[color:var(--mute)]">
        Event logs via Tenderly&apos;s public gateway, supply from DefiLlama, rates from FRED.
      </footer>
    </PageShell>
  );
}
