/**
 * Regenerates the USDC share card from the issuance snapshot: docs/img/usdc-share-card.svg and, when
 * rsvg-convert is installed, a 1024px-wide PNG beside it.
 *
 *   npm run card:usdc-share           render from the snapshot (refuses a snapshot that is not from today)
 *   Use the separate capture command for a new dated data package.
 *
 * --allow-stale renders an older snapshot anyway; the card still shows its as-of date.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cardData, cardSvg, CARD_WIDTH } from '../src/lib/usdcShareCard';

const args = new Set(process.argv.slice(2));

if (args.has('--refresh')) throw Error('First create and review a complete snapshot with npm run capture.');

const d = cardData();
const today = new Date().toISOString().slice(0, 10);
if (d.asOf.slice(0, 10) !== today && !args.has('--allow-stale')) {
  console.error(`Snapshot is from ${d.asOf.slice(0, 10)}, not ${today}. Run: npm run capture -- YYYY-MM-DD (or pass --allow-stale).`);
  process.exit(1);
}

const dir = new URL('../docs/img/', import.meta.url);
mkdirSync(dir, { recursive: true });
const svgPath = new URL('usdc-share-card.svg', dir);
writeFileSync(svgPath, cardSvg(d));
console.log(`wrote ${svgPath.pathname} (data as of ${d.asOf}, through the week of ${d.lastWeek})`);

const pngPath = new URL('usdc-share-card.png', dir);
const png = spawnSync('rsvg-convert', ['-w', String(CARD_WIDTH), '-o', pngPath.pathname, svgPath.pathname], { stdio: 'inherit' });
if (png.error || png.status !== 0) throw Error('Install rsvg-convert to rebuild the share card');
else console.log(`wrote ${pngPath.pathname}`);
