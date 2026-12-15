import Link from 'next/link';
import { ASSETS } from '@/lib/issuance';
import { explorerParams, WEEK_WINDOWS, type issuanceView } from '@/lib/issuanceExplorer';
import { formatPercent, formatUsd, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';
import styles from './issuance-explorer.module.css';

type View = ReturnType<typeof issuanceView>;

// scripts/backfill-issuance.mjs starts on Sunday, Jan 1, 2023 (UTC).
const partialWeek = '2022-12-26';

function WeeklyChart({ view }: { view: View }) {
  const { rows, filters, mint, redeem, net } = view;
  const max = Math.max(1, ...rows.map((row) => Math.max(row.mint, row.redeem)));
  const unit = 10 ** Math.floor(Math.log10(max));
  const ceiling = Math.ceil(max / unit) * unit;
  const longSeries = rows.length > 52;
  const intervals = longSeries ? Math.floor(rows.length / 18) : 2;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => Math.round(i * (rows.length - 1) / intervals));
  return (
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>
        <h2 className="font-display" id="explorer-heading">{filters.asset} on Ethereum</h2>
        <span>
          {rows.length} {rows[0].week === partialWeek ? 'weekly bins · First week partial (Jan 1, 2023 only)' : 'complete weeks'} · Mondays UTC · USD
        </span>
      </figcaption>
      <dl aria-label={`${filters.asset} totals for selected window`} className={styles.totals}>
        {([['Mints', mint], ['Redemptions', redeem], ['Net', net]] as const).map(([label, value]) => (
          <div key={label}>
            <dt>{label !== 'Net' && <span aria-hidden="true">{label === 'Mints' ? '↑' : '↓'}</span>}{label}</dt>
            <dd title={formatUsd(value)} className="font-display">
              {label === 'Net' && value > 0 && '+'}{formatUsdCompact(value)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="sr-only">Weekly mints above zero and redemptions below, from the week of {formatWeek(rows[0].week)} through the week of {formatWeek(rows[rows.length - 1].week)}.</p>
      <div className={styles.chart}>
        <div className={styles.scale} aria-hidden="true">
          <span>{formatUsdCompact(ceiling)}</span>
          <span>$0</span>
          <span>{formatUsdCompact(-ceiling)}</span>
        </div>
        <div className={styles.plot} role="region" aria-label={`${filters.asset} weekly chart`} tabIndex={longSeries ? 0 : undefined}>
          <div style={{ minWidth: longSeries ? `${rows.length * 8}px` : undefined }} aria-hidden="true">
            <div className={styles.bars}>
              {rows.map((row) => (
                <div key={row.week} className={styles.week}
                  title={`Week of ${formatWeek(row.week)} · Mints ${formatUsd(row.mint)} · Redemptions ${formatUsd(row.redeem)} · Net ${formatUsd(row.net)}`}>
                  <div style={{ height: `${(row.mint / ceiling) * 100}%` }} />
                  <div style={{ height: `${(row.redeem / ceiling) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className={styles.dates}>
              {ticks.map((index, i) => (
                <span key={i} className={!longSeries && i === 1 ? 'hidden sm:inline' : undefined}>
                  {formatWeek(rows[index].week)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

export function IssuanceExplorer({ view }: { view: View }) {
  const { filters, rows } = view;
  const bridgeGross = view.bridgeMint + view.bridgeRedeem;
  const rawGross = view.normalizedGross + bridgeGross;
  const bridgeShare = rawGross > 0 ? bridgeGross / rawGross : 0;
  const alternate = explorerParams({ ...filters, includeBridge: !filters.includeBridge });
  const filename = `/api/issuance?${explorerParams(filters)}`;
  return (
    <section id="explorer" aria-label="Mint and redemption explorer" className={styles.explorer}>
      <form action="/issuance#explorer" method="get" className={styles.filters}>
        <div>
          <label htmlFor="issuance-asset">Asset</label>
          <select id="issuance-asset" name="asset" defaultValue={filters.asset}>
            {ASSETS.map((asset) => <option key={asset.id} value={asset.id}>{asset.id}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="issuance-window">Date range</label>
          <select id="issuance-window" name="weeks" defaultValue={filters.weeks}>
            {WEEK_WINDOWS.map((window) => <option key={window.id} value={window.id}>{window.id === 'all' ? window.label : `Last ${window.id} weeks`}</option>)}
          </select>
        </div>
        {filters.includeBridge && <input type="hidden" name="bridge" value="include" />}
        <button type="submit">Apply</button>
        <a href={filename}>Download CSV</a>
      </form>
      <div className={styles.evidence}>
        {rows.length ? <WeeklyChart view={view} /> : <p className="py-6">No complete weeks in the snapshot for this asset.</p>}
        {filters.asset === 'USDC' && (
          <div className={styles.bridge}>
            <p>
              <strong>CCTP transfers {filters.includeBridge ? 'included' : 'excluded'}.</strong>{' '}
              Moving USDC between chains accounts for {formatUsdCompact(bridgeGross)} of the {formatUsdCompact(rawGross)} in unadjusted mints and burns ({formatPercent(bridgeShare)}).
            </p>
            <Link href={`/issuance?${alternate}#explorer`}>
              {filters.includeBridge ? 'Exclude CCTP transfers' : 'Include CCTP transfers'}
            </Link>
          </div>
        )}
        {rows.length > 0 && (
          <details className={styles.values}>
            <summary>View weekly values</summary>
            <div className={styles.scroll} role="region" aria-label="Weekly values" tabIndex={0}>
              <table>
                <caption className="sr-only">Weekly {filters.asset} flows in US dollars</caption>
                <thead>
                  <tr>{['Week of', 'Mints', 'Redemptions', 'Net'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map((row) => (
                    <tr key={row.week}>
                      <th scope="row">{formatWeek(row.week)}{row.week === partialWeek && ' (partial)'}</th>
                      {[row.mint, row.redeem, row.net].map((value, index) =>
                        <td key={index}>{formatUsd(value)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
