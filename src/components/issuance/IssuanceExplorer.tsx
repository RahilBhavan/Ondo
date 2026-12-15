import Link from 'next/link';
import { ASSETS } from '@/lib/issuance';
import { explorerParams, WEEK_WINDOWS, type issuanceView } from '@/lib/issuanceExplorer';
import { formatPercent, formatUsd, formatUsdCompact } from '@/lib/format';
import { formatWeek } from '@/lib/flowStats';
import { WeeklyIssuancePlot } from './WeeklyIssuancePlot';
import styles from './issuance-explorer.module.css';

type View = ReturnType<typeof issuanceView>;

// scripts/backfill-issuance.mjs starts on Sunday, Jan 1, 2023 (UTC).
const partialWeek = '2022-12-26';

function WeeklyChart({ view }: { view: View }) {
  const { rows, filters, mint, redeem, net } = view;
  const plotRows = rows.map(({ week, mint, redeem, net }) => ({ week, mint, redeem, net }));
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
      <WeeklyIssuancePlot
        key={explorerParams(filters).toString()}
        asset={filters.asset}
        rows={plotRows}
        partialWeek={partialWeek}
      />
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
        {rows.length ? <WeeklyChart view={view} /> : <p className="py-6">No complete weeks in the snapshot for this asset.</p>}
        {rows.length > 0 && (
          <details className={styles.values}>
            <summary>View all weekly values</summary>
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
