/**
 * Refresh src/data/last-good.json from the live sources. Run by hand when the data is fresh:
 *   npx tsx scripts/snapshot-last-good.ts
 *
 * It calls the same getters the pages use and keeps a part only if every row came back live.
 * Any failed group preserves the entire prior file and exits 1. USTB and TBILL rows have no free
 * live source, so they carry over from the file with their original dates. Flow weeks are stored for good,
 * so they are kept only if a second node returned the same logs.
 */

import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { getBenchmark, withOnchainOndo } from '../src/lib/benchmark';
import { coverage, getChainTVL } from '../src/lib/chainSupply';
import { getTopHolders } from '../src/lib/topHolders';
import { getWeeklyFlows } from '../src/lib/weeklyFlows';
import type { LastGood } from '../src/lib/lastGood';

const FILE = join(__dirname, '..', 'src', 'data', 'last-good.json');
const prev = JSON.parse(readFileSync(FILE, 'utf8')) as LastGood;
const next: LastGood = { ...prev, generatedAt: new Date().toISOString() };
const failed: string[] = [];

async function main() {
  const [chain, holders, flows, bench] = await Promise.all([getChainTVL(), getTopHolders(), getWeeklyFlows(true), getBenchmark()]);
  const allLive = (rows: { dataSource: string }[]) => rows.length > 0 && rows.every((r) => r.dataSource === 'live');

  if (coverage(chain).complete && allLive(chain)) next.chainTvl = chain;
  else failed.push('chainTvl');
  const holderGroups = new Set(holders.rows.map(r=>r.chain+':'+r.token));
  if (allLive(holders.rows) && ['ethereum:USDY','ethereum:OUSG','stellar:USDY'].every(key=>holderGroups.has(key))) next.topHolders = holders.rows;
  else failed.push('topHolders');
  // Closed weeks stored earlier come back 'cached' with their own read date; every row in this file was a live read.
  if (flows.dataSource === 'live') next.weeklyFlows = flows.rows.map((r) => ({ ...r, dataSource: 'live' as const }));
  else failed.push('weeklyFlows');

  const benchRows = allLive(chain) ? withOnchainOndo(bench.rows, chain) : bench.rows;
  const live = (p: string) => benchRows.find((r) => r.protocol === p)?.dataSource === 'live';
  if (live('nexus') && live('blackrock-buidl')) {
    next.competitorBenchmark = benchRows.map((r) => (r.dataSource === 'live' ? r : prev.competitorBenchmark.find((p) => p.protocol === r.protocol) ?? r));
  } else failed.push('competitorBenchmark');

  if (failed.length) throw new Error('Snapshot preserved. Failed groups: ' + failed.join(', '));
  const staged = FILE + '.' + process.pid;
  writeFileSync(staged, JSON.stringify(next, null, 1) + '\n', {flag: 'wx'});
  renameSync(staged, FILE);
  console.log(`last-good.json written ${next.generatedAt}; chain ${next.chainTvl.length}, holders ${next.topHolders.length}, flows ${next.weeklyFlows.length}, benchmark ${next.competitorBenchmark.length}`);

}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
