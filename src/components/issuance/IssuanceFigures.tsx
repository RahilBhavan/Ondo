import { ASSETS, CUT_DATES, PRE_WEEKS, TAIL_WEEKS, cumulativeNet, episodeResults, episodes } from '@/lib/issuance';
import { formatPercent, formatUsd } from '@/lib/format';
import { EpisodeDumbbell } from './EpisodeDumbbell';
import { NetShareMultiples } from './NetShareMultiples';

/** The two figures, shared by /issuance and /summary. `compact` is the print size. */
export function Figure1({ compact }: { compact?: boolean }) {
  const panels = ASSETS.map((asset) => ({ asset, points: cumulativeNet(asset.id) }));
  // Cumulative series include a closing Monday after the final week of flows.
  const bounds = panels.flatMap(({ points }) => points.length ? [points[0].week, points[points.length - 1].week] : []).sort();
  if (!bounds.length) return <p>No cumulative issuance observations are available.</p>;

  return (
    <NetShareMultiples
      panels={panels}
      episodes={episodes()}
      cuts={CUT_DATES}
      tailWeeks={TAIL_WEEKS}
      start={bounds[0]}
      end={bounds[bounds.length - 1]}
      compact={compact}
    />
  );
}

function weeklyMean(dollars: number | null, z: number | null) {
  if (dollars === null || z === null) return 'Insufficient history';
  return <>{formatUsd(dollars)} <span className="block text-[var(--mute)]">{z > 0 ? '+' : ''}{z.toFixed(2)}σ</span></>;
}

export function Figure2({ compact }: { compact?: boolean }) {
  const results = episodeResults();
  return (
    <>
      <EpisodeDumbbell assets={ASSETS} episodes={episodes()} results={results} limit={1} preWeeks={PRE_WEEKS} compact={compact} />
      <details className="mt-3 text-sm print:hidden">
        <summary className="w-fit cursor-pointer py-2 font-semibold underline underline-offset-4">View weekly averages by period</summary>
        <table className="w-full text-right tabular-nums">
          <caption className="py-2 text-left">
            Mean weekly net issuance in USD and standard deviations from each asset’s average.
            Rank shows the share of same-length comparison periods with lower issuance.
          </caption>
          <thead>
            <tr className="border-b border-[var(--ink)]">
              <th scope="col" className="text-left">Asset</th>
              <th scope="col" className="text-left">Rate cuts</th>
              <th scope="col">Before</th>
              <th scope="col">During</th>
              <th scope="col">Rank</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.asset + r.episode.firstCut} className="border-b border-[var(--hairline)] [&_td]:py-2">
                <th scope="row" className="text-left">{r.asset}</th>
                <td className="text-left">{r.episode.label}</td>
                <td>{weeklyMean(r.preUsd, r.preZ)}</td>
                <td>{weeklyMean(r.duringUsd, r.duringZ)}</td>
                <td>{r.percentile === null ? 'N/A' : formatPercent(r.percentile)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
