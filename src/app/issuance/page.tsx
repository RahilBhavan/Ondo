import type { Metadata } from 'next';
import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { IssuanceExplorer } from '@/components/issuance/IssuanceExplorer';
import { issuanceView, type ExplorerQuery } from '@/lib/issuanceExplorer';
import styles from '@/components/issuance/issuance-explorer.module.css';
import { ChainTable } from '@/components/issuance/ChainTable';
import { Figure1, Figure2 } from '@/components/issuance/IssuanceFigures';
import { TotalsTable } from '@/components/issuance/TotalsTable';
import { NEWS_EVENTS, PRE_WEEKS, TAIL_WEEKS, eventWindow, issuanceSummary, totals } from '@/lib/issuance';
import { formatTrillions, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';

export const metadata: Metadata = {
  title: 'Stablecoin and Treasury-fund flows',
  description: 'Weekly Ethereum mints and redemptions for USDC, USDT, PYUSD, BUIDL, OUSG and USDY, plus stablecoin supply by chain and net issuance around Fed rate cuts.',
};

const LINKS = [
  { label: 'Ondo flows', href: '/flows' },
  { label: 'Summary', href: '/summary' },
  { label: 'USDPT', href: '/usdpt' },
];

const money = (v: number | null) => (v === null ? 'n/a' : formatUsdCompact(v));

export default async function IssuancePage({ searchParams }: { searchParams: Promise<ExplorerQuery> }) {
  const s = issuanceSummary();
  const view = issuanceView(await searchParams);
  return (
    <PageShell brand={{ label: 'Stablecoin flows', href: '/issuance' }} links={LINKS}>
      <div>
        <header className={styles.intro}>
          <h1 className="font-display">Mints and<br />redemptions</h1>
          <div>
            <p>
              Ethereum logs record <strong>{formatTrillions(s.grossUsd)}</strong> in mints and redemptions across six stablecoins and tokenized funds, excluding USDC transfers between chains via CCTP.
            </p>
            <div className={styles.meta}>
              <span>Snapshot from {formatWeek(s.asOf)}</span>
              <a href="#methodology">Methodology</a>
            </div>
          </div>
        </header>
        <IssuanceExplorer view={view} />
      </div>

      <section className={styles.section} aria-labelledby="totals-heading">
        <h2 id="totals-heading" className="font-display">All six assets through the week of {formatWeek(s.lastWeek)}</h2>
        <p className={styles.note}>
          USDC accounted for {Math.round(s.usdcShareOfGross * 100)}% of Ethereum mints and redemptions in this sample.
          Counting {formatUsdCompact(s.cctpBridgedUsd)} in CCTP transfers would raise the combined total from {formatTrillions(s.grossUsd)} to {formatTrillions(s.grossWithCctpUsd)}.
        </p>
        <div role="region" aria-label="Full snapshot totals on Ethereum excluding CCTP" tabIndex={0} className={styles.scroll}>
          <TotalsTable rows={totals()} />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="fig1-heading">
        <h2 id="fig1-heading" className="font-display">Cumulative net issuance</h2>
        <p className={styles.note}>
          For USDC, USDT and PYUSD, the lines track changes in circulating supply across all chains.
          For BUIDL, OUSG and USDY, they track Ethereum mints minus redemptions. Each asset has its own dollar scale.
        </p>
        <Figure1 />
        <p className="max-w-[76ch] text-[color:var(--mute)]">
          Each tick marks a Fed rate cut. Shading runs from the first cut in a series through {TAIL_WEEKS} weeks after the last.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="fig2-heading">
        <h2 id="fig2-heading" className="font-display">Net issuance around Fed rate cuts</h2>
        <p className={styles.note}>
          Open dots show the average for the {PRE_WEEKS} weeks before the first cut. Solid dots show the average during the shaded period.
          Zero marks each asset&apos;s average weekly net issuance over the sample. Distances are in standard deviations.
        </p>
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="Rate cut comparison by asset">
          <div className="min-w-[38rem] max-w-[52rem]">
            <Figure2 />
          </div>
        </div>
        <p className={styles.note}>
          Two periods cannot establish whether rate cuts caused a change. USDY&apos;s InstantManager began in December 2025, after both periods started.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="chains-heading">
        <h2 id="chains-heading" className="font-display">Circulating supply by chain</h2>
        <p className={styles.note}>
          DefiLlama reports where supply sits across chains. The explorer counts activity on Ethereum alone.
          The <Link href="/">Ondo overview</Link> covers OUSG and USDY. This snapshot has no chain breakdown for BUIDL.
        </p>
        <ChainTable />
      </section>

      <section className={styles.section} aria-labelledby="news-heading">
        <h2 id="news-heading" className="font-display">Supply changes around two events</h2>
        <p className={styles.note}>
          Average weekly change in circulating supply across all chains over the four weeks before each event and the four weeks starting with the event week.
        </p>
        <div className={styles.events}>
          {NEWS_EVENTS.map((event) => (
            <div key={event.date}>
              <time className="text-sm text-[color:var(--mute)]" dateTime={event.date}>{formatWeek(event.date)}</time>
              <h3>{event.label}</h3>
              <table>
                <caption className="sr-only">Mean weekly change in USD around {event.label}</caption>
                <thead>
                  <tr>
                    <th scope="col">Asset</th>
                    <th scope="col">Before</th>
                    <th scope="col">From event</th>
                  </tr>
                </thead>
                <tbody>
                  {event.assets.map((asset) => {
                    const w = eventWindow(asset, event.date);
                    return (
                      <tr key={asset}>
                        <th scope="row">{asset}</th>
                        <td>{money(w.before)}</td>
                        <td>{money(w.after)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </section>

      <section id="methodology" aria-labelledby="methodology-heading" className={`${styles.section} ${styles.methodGrid}`}>
        <h2 id="methodology-heading" className="font-display">Methodology</h2>
        <dl className={styles.methods}>
          <div>
            <dt>Weekly totals</dt>
            <dd>
              Weeks start Monday at 00:00 UTC. The USDC logs start on Sunday, January 1, 2023, the last day of the week of December 26, 2022. The snapshot omits the incomplete final week. Gross volume adds mints and redemptions.
              Net issuance subtracts redemptions from mints in the explorer.
            </dd>
          </div>
          <div>
            <dt>Ethereum contract events</dt>
            <dd>
              USDC uses Mint and Burn, USDT uses Issue and Redeem, and PYUSD uses transfers from and to the zero address.
              BUIDL uses Issue and Burn. Daily dividends account for about 1% of its mint volume.
              OUSG and USDY use InstantManager subscriptions and redemptions, which cover only one route for OUSG.
            </dd>
          </div>
          <div>
            <dt>Exclusions</dt>
            <dd>
              Circle&apos;s CCTP burns USDC on one chain and mints it on another. The explorer excludes these transfers by default.
              All views exclude the mistaken 300 trillion PYUSD mint and matching burn on October 15, 2025.
            </dd>
          </div>
          <div>
            <dt>Sources</dt>
            <dd>
              The snapshot uses Ethereum logs from Tenderly&apos;s public gateway, circulating supply from DefiLlama and effective dates of Fed rate cuts from FRED.
              Ethereum logs miss activity on other chains, including Tron, which holds about half of USDT supply.
            </dd>
          </div>
        </dl>
      </section>

      <footer className="border-t border-[color:var(--hairline)] py-8 text-sm text-[color:var(--mute)]">
        <Link href="/summary" className="underline underline-offset-4">One-page summary</Link>
        <span className="ml-6">Technical definitions in docs/METHODOLOGY.md, Pillar 5 and ADR-009.</span>
      </footer>
    </PageShell>
  );
}
