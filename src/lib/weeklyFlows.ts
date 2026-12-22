/**
 * Weekly instant mint/redeem flows (Pillar 2) for OUSG and USDY.
 *
 * Closed weeks come from the stored series (src/data/last-good.json, labeled cached with the date
 * they were read). Weeks after it are read live from InstantManager event logs
 * (src/lib/flowEvents.ts; definition in queries/mint_redeem_volume.sql). Any error returns the
 * stored series alone and logs why. With no stored series the rows are empty and the page says so.
 */

import { aggregateWeekly, fetchFlowEvents, flowsSourceUrl } from './flowEvents';
import { isCompleteWeek, mondayOf } from './flowStats';
import { asCached, LAST_GOOD } from './lastGood';
import type { DataSource, FlowEvent, WeeklyFlow } from './types';

export interface WeeklyFlowsResult {
  rows: WeeklyFlow[];
  dataSource: DataSource;
  /** Source page (contract event logs) when live, else null */
  queryUrl: string | null;
}

function lastGoodResult(reason: string): WeeklyFlowsResult {
  console.warn(`[weeklyFlows] using last good series: ${reason}`);
  return { rows: asCached(LAST_GOOD.weeklyFlows), dataSource: 'cached', queryUrl: null };
}

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Weeks of the stored series that had ended when they were read, and the Monday after them. */
export function closedWeeks(stored: WeeklyFlow[]): { rows: WeeklyFlow[]; nextMonday: string } | null {
  const rows = stored.filter((r) => isCompleteWeek(r.week, r.asOf));
  if (rows.length === 0) return null;
  const last = rows.reduce((max, r) => (r.week > max ? r.week : max), '');
  return { rows, nextMonday: new Date(Date.parse(`${last}T00:00:00Z`) + WEEK_MS).toISOString().slice(0, 10) };
}

/**
 * Stored closed weeks plus the live weeks after them. A token with no event this week gets a zero
 * row, so both tokens' series run through the same read date. `asOf` is the time of the last block
 * read, never the clock: it decides which weeks later count as closed.
 */
export function joinFlows(closed: WeeklyFlow[], events: FlowEvent[], asOf: string): WeeklyFlow[] {
  const live = aggregateWeekly(events, asOf);
  const week = mondayOf(asOf);
  for (const token of ['OUSG', 'USDY'] as const) {
    // A cached read can end before the stored weeks do; a stored week is never replaced by a zero row.
    if ([...closed, ...live].some((r) => r.token === token && r.week >= week)) continue;
    live.push({
      week,
      token,
      mintVolumeUsd: 0,
      redeemVolumeUsd: 0,
      netFlowUsd: 0,
      mintCount: 0,
      redeemCount: 0,
      uniqueMinters: 0,
      uniqueRedeemers: 0,
      uniqueWallets: 0,
      dataSource: 'live',
      asOf,
      source: flowsSourceUrl(token),
    });
  }
  return [...asCached(closed), ...live].sort((a, b) => a.week.localeCompare(b.week) || a.token.localeCompare(b.token));
}

/** `confirm` (used by the snapshot script) also requires a second node to return the same logs. */
export async function getWeeklyFlows(confirm = false): Promise<WeeklyFlowsResult> {
  const closed = closedWeeks(LAST_GOOD.weeklyFlows);
  if (!closed) return lastGoodResult('no closed weeks stored to extend');
  try {
    const started = Date.now();
    const { events, asOf, calls } = await fetchFlowEvents(closed.nextMonday, confirm);
    console.info(`[weeklyFlows] ${events.length} events since ${closed.nextMonday}, ${calls} log windows, ${Date.now() - started}ms`);
    return { rows: joinFlows(closed.rows, events, asOf), dataSource: 'live', queryUrl: flowsSourceUrl('OUSG') };
  } catch (err) {
    return lastGoodResult(`event logs failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}
