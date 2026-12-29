ETHEREUM ISSUANCE    /    REPRODUCTION RECORD    /    28 DEC 2026

From a clean extraction, run with Python 3.11+ (standard library only)
  sha256sum -c SHA256SUMS
  python3 audit.py
  sha256sum -c SHA256SUMS
Stop on a failed hash, missing file or assertion. No automatic updates.
CSV dollars are nominal, as in the capture. No exchange prices are inferred.
The coverage file reports active weeks, not proof of uninterrupted RPC coverage.

Frozen source
  RahilBhavan/Ondo 04aaca1be13d9d74ab82370629c5aa567862700c
  src/data/issuance.json       25 Oct 2026   Tenderly mainnet
  src/data/supply-by-chain.json 24 Oct 2026  DefiLlama Monday observations
  src/data/rates.json          24 Oct 2026   FRED DFEDTARU and DFF
  scripts/backfill-*.mjs       original source for inspection, not required to run
Weekly inputs are aggregates, not raw log receipts. Block 16308190 was
Jan 1 at 00:00:11 UTC. Block 26271672 was the captured head. Ignore the
bucket starting October 19 in headline sums, including its bridge events.
Audit counts in the source include that bucket and precede the PYUSD
transaction exclusion. The extractor drops the October 2025 erroneous mint
and reversal. Token events differ by contract. OUSG combines two manager
versions and USDY captures only the specified manager. No common launch
date, issuer-cash measure, wallet attribution or worldwide census is implied.

CCTP
  Event topic 1 matches either USDC minter or burner in backfill-issuance.mjs.
  v1 0xc4922d64a24675e16e1586e3e3aa56c06fabe907
  v2 0xfd78ee919681417d192449715b2594ab58f5d002
  At block 26222895, localTokenMessenger() selector 0x770fc1f0 returned
  v1 0xbd3fa81b58ba92a82136038b25adec7066af3155
  v2 0x28b5a0e9c621a5badaa536219b3a228c8168cf5d
  Circle v2 reference opened 28 Dec 2026
  https://developers.circle.com/cctp/references/contract-addresses
These checks do not independently classify every historical event.
Gross adds both directions. Net subtracts burns. Keep bridge events when
comparing Ethereum supply. Subtract them for the adjusted gross headline.

Optional archive replication (requires public Tenderly availability)
In a separate copy run python3 collect.py and python3 delta.py, then compare
blocks.json and delta.json to the originals. RPC errors stop the run.
Supply values in blocks.json use six decimal places as integer micro-units.
Each exact block precedes Monday UTC and the following block brackets it.
The estimated block recreates the original 25,000-block interpolation.
Subtract the opening balance from the closing balance at each pair of
cutoffs. delta.json checks USDC Mint and Burn in the two displaced blocks.
Block 26222894 log 337 accounts for the timing adjustment. Contract supply
is distinct from a vendor's circulating estimate. The exact vendor block,
excluded balances and retrospective corrections are unknown. Percent
errors divide the absolute old gap by absolute circulating change.
Residuals fit the rounding bound of one dollar per weekly mint/burn pair.
This does not establish gross completeness or the cause of any residual.

Rate sensitivity
  Use the week of the first cut or the following Monday through the fourth
  week after the final cut, inclusive. Sample controls from the earliest
  available week, exclude both episodes and 12 weeks before each, advance
  by a full window after each accepted control. CSV end dates are exclusive.
  Forward or backward shifted sets may share weeks with one another.
  Missing event weeks within a series count as zero per the repository.
  BUIDL 1% assumption follows the approximate share in the base methodology.
  There are no event-level dividend identifiers in the weekly input.

Separate USDC sensitivity (28 Dec 2026, python3 balances.py)
The DefiLlama adapter source available before the snapshot calls balanceOf
on a Circle address as unreleased. See both files, opened 28 Dec 2026.
https://raw.githubusercontent.com/DefiLlama/peggedassets-server/e4c26a491c26a17c3b0ecb3580e82bd165495f26/src/adapters/peggedAssets/usd-coin/index.ts
https://raw.githubusercontent.com/DefiLlama/peggedassets-server/e4c26a491c26a17c3b0ecb3580e82bd165495f26/src/adapters/peggedAssets/usd-coin/config.ts
At the exact USDC start and end blocks it held 412,040,604.631672 and
77,573,542.667952 USDC. Assuming both observations exclude it increases
the estimated circulating change by 334,467,061.963720 USDC, leaving
a gap of -180,370,338.592992. Historical application of that rule is
unconfirmed, so the main table retains the entire unexplained difference.

Additional checks, 28 Dec 2026
  usdt.py queries ethereum.reth.rs for Issue(uint256), Redeem(uint256)
  and DestroyedBlackFunds(address,uint256). usdt-topics.json lists their
  selectors in that order. It queries Tenderly for totalSupply. Re-run
  in a disposable private folder. Delete .usdt-cache after verification.
  That temporary cache contains raw logs. Only block, log position, kind
  and integer amount remain in usdt.json. One USDT equals 1,000,000 units.
  The scan starts after block 16315361 and includes block 26222895.
  The USDT comparison runs from Jan 2, 2023 to Oct 19, 2026 UTC.
  Destruction is a separate adjustment, excluded from Issue less Redeem.
  usdt-bridge.csv preserves the difference from DefiLlama. Contract supply
  and circulating supply need not cover the same balances.
  sample.py compares USDC Mint and Burn receipts at blocks 26221396 to
  26222895 from Tenderly and ethereum.reth.rs. Both digests cover log
  identity, transaction, topics and data in sorted order. Agreement here
  cannot prove the rest of the historical capture was complete.
  weekly.csv gives reported changes and interior gaps by chain. For
  sensitivity.csv only, assume the last observation stayed unchanged
  during each internal gap. Never extrapolate before a chain first
  reports or after its final observation. timing.csv uses four weeks per
  window and exclusive end dates. See episodes.csv for the separate rate
  analysis. An event-week comparison can include days before the event.
  The evidence ID is the first twelve hex digits of SHA-256 of SHA256SUMS.
  It identifies these sources and calculations independently of layout.
  Run tail_check.py after usdt.py to verify the timestamp of the last
  Issue or Redeem. Later destruction records remain in the supply check.
