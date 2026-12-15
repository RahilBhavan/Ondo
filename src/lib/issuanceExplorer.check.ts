import assert from 'node:assert/strict';
import { LAST_COMPLETE_WEEK, SNAPSHOT, totals, weeklySeries } from './issuance';
import { explorerParams, issuanceCsv, issuanceView, resolveFilters } from './issuanceExplorer';
import { usdptEvidence } from './usdpt';

const defaults = resolveFilters({ asset: 'unsafe', weeks: ['12', '52'], bridge: 'invalid' });
assert.deepEqual(defaults, { asset: 'USDC', weeks: '26', includeBridge: false });

const normalized = issuanceView({ asset: 'USDC', weeks: 'all' });
const including = issuanceView({ asset: 'USDC', weeks: 'all', bridge: 'include' });
const reference = totals().find((row) => row.asset.id === 'USDC')!;
assert.equal(normalized.mint, reference.mint);
assert.equal(normalized.redeem, reference.redeem);
assert.equal(including.mint - normalized.mint, normalized.bridgeMint);
assert.equal(including.redeem - normalized.redeem, normalized.bridgeRedeem);
assert.equal(including.normalizedGross, normalized.normalizedGross);
assert.equal(normalized.bridgeMint + normalized.bridgeRedeem, reference.bridged);
assert.ok(normalized.bridgeMint > 0);
assert.equal(normalized.rows.at(-1)?.week, LAST_COMPLETE_WEEK);

const pyusd = issuanceView({ asset: 'PYUSD', weeks: '12', bridge: 'include' });
assert.equal(pyusd.filters.includeBridge, false);
assert.equal(pyusd.rows.length, 12);
assert.deepEqual(pyusd.rows, weeklySeries('PYUSD').slice(-12));
assert.equal(explorerParams(pyusd.filters).toString(), 'asset=PYUSD&weeks=12');

const csv = issuanceCsv(pyusd).trim().split('\r\n');
assert.equal(csv.length, pyusd.rows.length + 1);
assert.equal(csv[1], [
  pyusd.rows[0].week, 'PYUSD', 'Ethereum', SNAPSHOT.flowsAsOf, false,
  pyusd.rows[0].mint, pyusd.rows[0].redeem, pyusd.rows[0].net, 0, 0,
].join(','));

const evidence = usdptEvidence();
assert.equal(evidence.supply.tokenAmount, 10_211_528.811497);
assert.equal(evidence.reports[0].date, '2026-10-31');
assert.equal(evidence.reports[0].differenceDollarsAtPar, 111_137);
assert.ok(evidence.reports[0].coverageRatioAtPar > 1);

console.log('OK: filters, bridge adjustment, CSV, complete-week bounds and USDPT evidence.');
