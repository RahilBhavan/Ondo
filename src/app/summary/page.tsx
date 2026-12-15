import type { Metadata } from 'next';
import { PageShell } from '@/components/ui/PageShell';
import { Figure1, Figure2 } from '@/components/issuance/IssuanceFigures';
import { TotalsTable } from '@/components/issuance/TotalsTable';
import { ASSETS, chainShares, eventWindow, issuanceSummary, PRE_WEEKS, TAIL_WEEKS, totals, zDuring } from '@/lib/issuance';
import { formatPercent, formatTrillions, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Stablecoin and Treasury-fund issuance around Fed rate cuts',
  description: 'A one-page comparison of weekly issuance around the 2024 and 2025 Fed rate cuts across six assets.',
};

const sd = (v: number | null) => v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(2)}σ`;
const money = (v: number | null) => v === null ? '—' : formatUsdCompact(v);
const share = (data: ReturnType<typeof chainShares>, name: string) => {
  const row = data.chains.find((x) => x.chain === name);
  return row ? formatPercent(row.share) : 'unavailable';
};

export default function SummaryPage() {
  const s = issuanceSummary();
  const [first, second] = s.episodes;
  const usdc = chainShares('USDC');
  const usdt = chainShares('USDT');
  const rank = s.episodeResults.find((r) => r.asset === 'USDC' && r.episode.firstCut === first.firstCut)?.percentile;
  const events = [
    { label: 'USDC depeg', date: '2023-03-11' },
    { label: 'GENIUS Act signed', date: '2025-07-18' },
  ];

  return (
    <PageShell brand={{ label: 'Summary', href: '/summary' }}>
      <article className={styles.sheet}>
        <header>
          <div className={styles.byline}>
            <strong>Rahil Bhavan Research</strong>
            <span className="print:hidden">Print or save as PDF · A4</span>
            <span>Snapshot · {formatWeek(s.asOf)}</span>
          </div>
          <h1 className="font-display">USDT issuance ran above average in both rate-cut periods</h1>
          <p className={styles.lead}>
            Weekly net USDT issuance averaged {sd(zDuring(s.episodeResults, 'USDT', 0))} in the 2024 Fed easing period and {sd(zDuring(s.episodeResults, 'USDT', 1))} in 2025 relative to its own history.
            In 2024, USDC also grew faster than usual while BUIDL and OUSG lagged their averages.
            In 2025, USDC and OUSG returned close to average. BUIDL had its weakest comparable stretch.
            Two episodes cannot establish that rate cuts caused these changes.
          </p>
        </header>

        <section className={styles.history}>
          <h2>Cumulative net issuance</h2>
          <p>January 2023 through the week of {formatWeek(s.lastWeek)}. Stablecoins use all-chain supply changes. Funds use Ethereum flows. Dollar scales vary by asset. Shading marks easing periods, with ticks at each cut.</p>
          <Figure1 compact />
        </section>

        <div className={styles.columns}>
          <section>
            <h2>Weekly net issuance around cuts</h2>
            <p>Distance from each asset’s full-sample mean in standard deviations (σ). Zero means average issuance.</p>
            <div className={styles.dots}><Figure2 compact /></div>
            <table className={styles.mobileRates}>
              <caption className="caption-bottom pt-2 text-left">Dashes indicate insufficient history.</caption>
              <thead><tr><th>Asset</th><th>Year</th><th>Before</th><th>During</th></tr></thead>
              <tbody>
                {s.episodeResults.map((r) => (
                  <tr key={r.asset + r.episode.firstCut}>
                    <th scope="row">{r.asset}</th><td>{r.episode.firstCut.slice(0, 4)}</td>
                    <td>{sd(r.preZ)}</td><td>{sd(r.duringZ)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className={styles.printRates}>
              <thead>
                <tr>
                  <th scope="col" rowSpan={2}>Asset</th>
                  <th scope="colgroup" colSpan={2}>2024</th>
                  <th scope="colgroup" colSpan={2}>2025</th>
                </tr>
                <tr><th scope="col">Before</th><th scope="col">During</th><th scope="col">Before</th><th scope="col">During</th></tr>
              </thead>
              <tbody>
                {ASSETS.map(({ id }) => (
                  <tr key={id}>
                    <th scope="row">{id}</th>
                    {[first, second].flatMap(({ firstCut }) => {
                      const row = s.episodeResults.find((result) => result.asset === id && result.episode.firstCut === firstCut);
                      return [
                        <td key={`${firstCut}-before`}>{sd(row?.preZ ?? null)}</td>,
                        <td key={`${firstCut}-during`}>{sd(row?.duringZ ?? null)}</td>,
                      ];
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              {first.label} ({first.bps} bp) and {second.label} ({second.bps} bp).
              {rank != null && ` USDC’s 2024 mean exceeded ${formatPercent(rank)} of comparable windows.`}
              {' '}No comparable BUIDL window had a lower mean than 2025. These same-length windows overlap.
            </p>
          </section>
          <section>
            <h2>Ethereum mints and redemptions</h2>
            <p>
              <strong>{formatTrillions(s.grossUsd)} gross</strong> across five issuers. Counting {formatUsdCompact(s.cctpBridgedUsd)} of Circle CCTP transfers between chains would raise that to {formatTrillions(s.grossWithCctpUsd)}.
            </p>
            <div className={styles.totals}><TotalsTable rows={totals()} compact /></div>
            <p>
              USDC accounted for {formatPercent(s.usdcShareOfGross)} of gross volume. Repeated minting and redemption can raise volume without increasing supply.
            </p>
          </section>
        </div>

        <div className={styles.columns}>
          <section>
            <h2>Supply by chain</h2>
            <p>
              On {formatWeek(usdc.week)}, Ethereum held {share(usdc, 'Ethereum')} of USDC, Hyperliquid L1 {share(usdc, 'Hyperliquid L1')} and Solana {share(usdc, 'Solana')}.
              {' '}Tron held {share(usdt, 'Tron')} of USDT and Ethereum {share(usdt, 'Ethereum')}. Ethereum alone misses much of Tether’s supply.
            </p>
          </section>
          <section>
            <h2>Weekly net issuance around events</h2>
            <p>Four weeks before the event week, then four weeks starting with it.</p>
            <table className={styles.events}>
              <thead><tr><th>Event</th><th>Asset</th><th>Before</th><th>From event</th></tr></thead>
              {events.map(({ label, date }) => (
                <tbody key={date}>
                  {(['USDC', 'USDT'] as const).map((asset, i) => {
                    const event = eventWindow(asset, date);
                    return (
                      <tr key={date + asset}>
                        {i === 0 && <th rowSpan={2} scope="rowgroup">{label}<br />{formatWeek(date)}</th>}
                        <th scope="row">{asset}</th><td>{money(event.before)}</td><td>{money(event.after)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </section>
        </div>

        <footer className={styles.columns}>
          <p>
            <strong>Net issuance.</strong> DefiLlama’s Monday-to-Monday change in circulating supply across chains for USDC, USDT and PYUSD. Ethereum mints less redemptions for BUIDL, OUSG and USDY.
            FRED target cuts less than 120 days apart form one episode. Compare the {PRE_WEEKS} weeks before the first cut with its week through {TAIL_WEEKS} weeks after the last cut.
          </p>
          <p>
            <strong>Ethereum logs.</strong> USDC Mint/Burn, USDT Issue/Redeem, PYUSD transfers to or from zero, BUIDL Issue/Burn and Ondo InstantManager events. Excludes CCTP and Paxos’s erroneous 300 trillion PYUSD mint and burn. About 1% of BUIDL mints are dividends. USDY starts December 2025.{' '}
            <a href="https://github.com/RahilBhavan/Ondo/blob/main/docs/METHODOLOGY.md">github.com/RahilBhavan/Ondo · Methods, Pillar 5</a>
          </p>
        </footer>
      </article>
    </PageShell>
  );
}
