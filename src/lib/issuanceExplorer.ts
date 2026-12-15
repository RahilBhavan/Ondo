import { ASSETS, SNAPSHOT, weeklySeries, type AssetId } from './issuance';

export const WEEK_WINDOWS = [
  { id: '12', label: 'Last 12 complete weeks' },
  { id: '26', label: 'Last 26 complete weeks' },
  { id: '52', label: 'Last 52 complete weeks' },
  { id: 'all', label: 'Full snapshot' },
] as const;

type WindowId = (typeof WEEK_WINDOWS)[number]['id'];
export type ExplorerQuery = Record<string, string | string[] | undefined>;

interface Filters {
  asset: AssetId;
  weeks: WindowId;
  includeBridge: boolean;
}

export function resolveFilters(query: ExplorerQuery): Filters {
  const asset = ASSETS.find((item) => item.id === query.asset)?.id ?? 'USDC';
  const weeks = WEEK_WINDOWS.find((item) => item.id === query.weeks)?.id ?? '26';
  return { asset, weeks, includeBridge: asset === 'USDC' && query.bridge === 'include' };
}

export function issuanceView(query: ExplorerQuery) {
  const filters = resolveFilters(query);
  const series = weeklySeries(filters.asset);
  const window = filters.weeks === 'all' ? series : series.slice(-Number(filters.weeks));
  const rows = window.map((week) => {
    const mint = week.mint + (filters.includeBridge ? week.bridgeMint : 0);
    const redeem = week.redeem + (filters.includeBridge ? week.bridgeRedeem : 0);
    return { ...week, mint, redeem, net: mint - redeem, gross: mint + redeem };
  });
  const sum = (field: 'mint' | 'redeem' | 'bridgeMint' | 'bridgeRedeem') =>
    rows.reduce((total, row) => total + row[field], 0);
  const mint = sum('mint');
  const redeem = sum('redeem');
  const bridgeMint = sum('bridgeMint');
  const bridgeRedeem = sum('bridgeRedeem');
  return {
    filters, rows, mint, redeem, bridgeMint, bridgeRedeem, net: mint - redeem,
    normalizedGross: mint + redeem - (filters.includeBridge ? bridgeMint + bridgeRedeem : 0),
  };
}

export function explorerParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams({ asset: filters.asset, weeks: filters.weeks });
  if (filters.includeBridge) params.set('bridge', 'include');
  return params;
}

export function issuanceCsv(view: ReturnType<typeof issuanceView>): string {
  return [
    'week_start_utc,asset,chain,snapshot_utc,cctp_included,mint_usd,redeem_usd,net_usd,cctp_mint_usd,cctp_redeem_usd',
    ...view.rows.map((row) => [
      row.week, view.filters.asset, 'Ethereum', SNAPSHOT.flowsAsOf, view.filters.includeBridge,
      row.mint, row.redeem, row.net, row.bridgeMint, row.bridgeRedeem,
    ].join(',')),
  ].join('\r\n') + '\r\n';
}
