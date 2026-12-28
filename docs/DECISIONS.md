# Architecture Decision Records

Why the dashboard is built the way it is: each record gives the context, the decision and its consequences, in date order. Later records can supersede earlier ones.

## ADR-001: Dune over Custom Subgraph
**Date:** 2026-04-09
**Status:** Accepted. Superseded by ADR-008 (2026-09-24): the app no longer calls Dune.
**Context:** Solo build, 28-day timeline, learning-as-we-go constraints
**Decision:** Use Dune Analytics managed indexing + SparkSQL instead of building
  a custom subgraph on The Graph
**Consequences:**
  - Faster to ship, less infrastructure to maintain
  - Rate limited on free tier — requires aggressive caching
  - Less control over indexing granularity
  - Acceptable for portfolio prototype; custom subgraph is v2 upgrade path

## ADR-002: Mock Data as First-Class Feature
**Date:** 2026-04-09
**Status:** Superseded by ADR-010 (2026-10-26): the dashboard no longer shows mocked values
**Context:** Nexus may have limited third-party issuer activity at launch
**Decision:** Build typed mockData.ts layer with source citations and DataSourceBadge
  UI component from day one, not as a fallback
**Consequences:**
  - Dashboard is functional and presentable regardless of on-chain activity
  - Methodology transparency becomes a differentiator, not a caveat
  - Requires discipline to maintain type parity between mock and live data

## ADR-003: Track OUSG/USDY as Nexus Proxy
**Date:** 2026-04-09
**Status:** Accepted
**Context:** Research revealed Ondo Nexus has no dedicated smart contracts. Nexus is a
  business initiative that diversifies OUSG's backing to include third-party tokenized
  Treasuries (Franklin Templeton, WisdomTree, Wellington, Fundbridge Capital). All
  on-chain activity flows through existing OUSG/USDY InstantManager contracts.
**Decision:** Dashboard tracks OUSG + USDY InstantManager events on Ethereum as the
  on-chain representation of Nexus activity. Dashboard title remains "Nexus Adoption
  Intelligence" but methodology docs explain the mapping.
**Consequences:**
  - No separate contract to index — simpler data layer
  - "Nexus adoption" is an interpretation layer on top of OUSG/USDY activity
  - Methodology transparency is critical — must explain this clearly
  - See docs/CONTRACT_RESEARCH.md for full findings

## ADR-004: Pillar 2 Pivot — Volume/Frequency over Settlement Delta
**Date:** 2026-04-09
**Status:** Accepted
**Context:** PRD specified Pillar 2 as "settlement time delta" (pairing RedemptionRequested
  and RedemptionSettled events). Research found InstantManager redemptions are atomic —
  single transaction, zero delay. No event pair exists to compute settlement time.
**Decision:** Redesign Pillar 2 to track mint/redeem volume and frequency metrics:
  daily USD volume, transaction counts, average transaction size, net flow (mint - redeem).
**Consequences:**
  - Loses the "settlement speed" narrative from the PRD
  - Gains richer volume/adoption trend data
  - Net flow (mint - redeem) becomes a stronger adoption signal
  - Competitive benchmark can still reference Ondo's "instant" claim qualitatively

## ADR-005: Ethereum-First Data Strategy
**Date:** 2026-04-09
**Status:** Accepted. Superseded by ADR-007 (2026-09-24): supply is read directly on all 13 chains, so non-EVM cells are no longer mocked by design.
**Context:** InstantManager contracts (where mint/redeem events fire) exist only on
  Ethereum. Other chains have bridged USDY tokens via LayerZero OFT adapters. Non-EVM
  chains (Solana, Sui, Aptos) lack Dune coverage entirely.
**Decision:** Two-tier data strategy:
  1. Ethereum: InstantManager events for mint/redeem + Transfer events for TVL
  2. Other EVM chains: Transfer events only (for TVL/holdings)
  3. Non-EVM chains: Mocked with public disclosure data
**Consequences:**
  - Mint/redeem metrics are Ethereum-only (most activity is here anyway)
  - Heatmap has mixed data sources — Live for EVM, Mocked for non-EVM
  - Each cell's data source is labeled via DataSourceBadge
  - v2 could add Solana indexing via Flipside or custom RPC

## ADR-006: Raw-Log Decoding for USDY and Legacy OUSG Inclusion
**Date:** 2026-09-23
**Status:** Accepted
**Context:** Checking Dune showed the current OUSG InstantManager is decoded as
  `ondo_ethereum.ousg_instantmanager_evt_*`, not the `ondofinance_ethereum` tables the
  docs name. The legacy OUSG InstantManager (0x28269899..., Apr 2024 to Apr 2025) is
  decoded under `ondofinance_ethereum`. The USDY InstantManager (0xa42613C2..., Dec 2025
  onward) is not decoded at all, but emits the same Subscription/Redemption events as OUSG.
**Decision:**
  1. Include the legacy OUSG contract. USD value = USDC amount in/out (1e6), USDC at $1.
  2. Decode USDY from `ethereum.logs` by topic0 (topic1 = wallet, data word 4 = USD value).
  3. Save the query on Dune as 8822192 (https://dune.com/queries/8822192).
**Consequences:**
  - OUSG history now starts Apr 2024 instead of Apr 2025
  - USDY history starts Dec 2025, when its InstantManager went live
  - Raw decode was validated by reproducing the decoded OUSG totals exactly
    ($879.79M minted, $514.45M redeemed, 222/222 wallets on 2026-09-23)
  - If Ondo changes the USDY event layout, the raw decode breaks silently; recheck against
    decoded OUSG if totals shift
  - Legacy USD values assume the USDC peg

## ADR-007: Home Page Sources: On-Chain Supply, Blockscout, DefiLlama Instead of Dune
**Date:** 2026-09-24
**Status:** Accepted
**Context:** ADR-001 and ADR-005 planned Dune Transfer events for holders, per-chain TVL
  and the benchmark. Three problems: the Dune account hit its datapoint limit and cannot
  re-execute queries; non-EVM chains (Solana, Sui, Aptos, Noble, Stellar, XRPL) are not on
  Dune, so half the heatmap would stay mocked; and every Dune read needs an API key.
**Decision:** Keep Dune only for weekly mint/redeem flows (query 8822192). Use:
  1. Total TVL, chain breakdown, heatmap: total supply read on each chain (RPC or chain API)
     × the Ethereum OndoOracle price (src/lib/chainSupply.ts, src/lib/prices.ts)
  2. Top holders: Blockscout token holders API, Ethereum only (src/lib/topHolders.ts)
  3. Benchmark: DefiLlama TVL per product; the Ondo row uses the on-chain total when every
     chain read is live, so it matches Total TVL (src/lib/benchmark.ts)
**Consequences:**
  - All 13 chains are live; no key needed for anything but Dune
  - Supply-based TVL counts any Ondo-held inventory, and includes BNB and XRPL, which
    DefiLlama leaves out, so Ondo TVL runs above DefiLlama's
  - Holders are Ethereum only
  - Flow data is only as fresh as the last Dune run; the page shows its date
  - Each getter falls back to a dated, labeled snapshot (mockData.ts then; last-good.json since ADR-010)

## ADR-008: Weekly Flows from Blockscout Logs Instead of Dune
**Date:** 2026-09-24
**Status:** Accepted
**Context:** The Dune account is over its free datapoint limit, so query 8822192 cannot
  re-run and weekly flows were frozen at the 2026-09-23 run. The metric only needs the
  InstantManager event logs, which are public.
**Decision:** Compute weekly flows in the app (src/lib/flowEvents.ts) from Blockscout's
  keyless v2 logs API, one series per contract and event, decoded with viem. The definition
  is unchanged: same contracts, events, USD fields and scaling, wallet fields, Monday UTC
  weeks and wallet counting as queries/mint_redeem_volume.sql, which stays as the written
  reference. Dune is removed from the app runtime (dune.ts, /api/dune, env vars).
  Pages at or below a fixed block cache for a week; newer pages refresh hourly.
**Consequences:**
  - Free, no key, and current to the hour instead of frozen
  - Validated against Dune query 8822192's last result on 2026-09-24: all 157 (week, token)
    rows through the week of 2026-09-14 match exactly on counts and unique wallets, and
    volumes match to the cent ($1,483.32M minted, $785.65M redeemed)
  - A cold load is about 51 calls and 12 seconds; a warm one is 5 calls. A cold build
    prerenders three routes in separate workers, about 153 calls against a 180 a minute
    limit. To absorb that: concurrent callers in one process share one load, at most 4
    pages are in flight per process, and a 429 waits (retry-after or x-ratelimit-reset,
    else 5s, 15s, 30s) for up to 60s before the mock fallback. staticPageGenerationTimeout
    is 120s so that wait cannot fail the build
  - Not used: Blockscout's Etherscan-style /api getLogs (keyless, about 10 calls, then the IP
    is blocked for up to an hour) and Routescan's Etherscan-style API (its address filter
    drops 5 legacy OUSG events in the week of 2024-09-23, which Dune and Blockscout have)
  - If Blockscout fails, the page shows the labeled mock series, as before

## ADR-009: Multi-Issuer Flows Tracker, Precomputed Snapshots
**Date:** 2026-10-17
**Status:** Accepted
**Context:** The dashboard covered only Ondo's OUSG and USDY. The goal is a stablecoin and tokenized-fund
  flows study: weekly mints and redemptions for USDC, USDT, PYUSD and BlackRock's BUIDL beside OUSG and
  USDY, by chain, and around Fed rate cuts. The Ondo pipeline (ADR-008) pages Blockscout's v2 logs API, which
  cannot serve this: USDC alone has about 3 million Mint and Burn events since 2023, and Blockscout's REST
  endpoint times out on the USDC address. Blockscout's keyless JSON-RPC allows about 10 calls, then blocks the
  IP for about 40 minutes.
**Decision:**
  1. A backfill script (`scripts/backfill-issuance.mjs`) reads event logs from Tenderly's public mainnet
     gateway in 100,000-block windows (halving on the 20,000-result cap) and writes `src/data/issuance.json`.
     A single wide `eth_getLogs` returned 22 of about 100,000 USDC mints with no error, so wide calls are never used.
  2. `scripts/backfill-context.mjs` writes DefiLlama circulating supply by chain and the FRED target rate.
  3. The page and the write-up read those dated snapshots through `src/lib/issuance.ts`. The existing live
     OUSG/USDY flows page is unchanged.
  4. Cross-chain USDC (Circle CCTP) mints and burns are counted separately and excluded from issuance:
     moving USDC between chains is not new money. Paxos's mistaken 300 trillion PYUSD mint and its burn
     (2025-10-15) are excluded for the same reason.
  5. Gross flows are Ethereum only. Chain coverage comes from circulating supply (DefiLlama), not from
     per-chain logs.
**Consequences:**
  - Badge semantics: rows read from chain logs by the script carry `live` with an `asOf` date that is the
    script run, not the page render. METHODOLOGY states this.
  - The snapshot goes stale until the script is rerun (about 25 minutes for USDC).
  - BUIDL mints include its daily dividend issuance, about 1% of mint volume; counts are not reported.
  - USDT and USDC volumes on other chains (Tron is the largest USDT chain) are not in the gross flows.
  - No claim about causation: there are two easing episodes in the sample.

## ADR-010: Last Good Values Replace Mocked Fallbacks; Stellar Holders; "About $1T" With the CCTP Caveat
**Date:** 2026-10-26
**Status:** Accepted. Supersedes the mockData.ts part of ADR-002 and ADR-007.
**Context:** The home page fell back to `src/lib/mockData.ts` when a live read failed. Some of those values were invented (the weekly flows were a seeded random series) and others had drifted far from the chain (Noble USDY mock 5.6M against 0.06M live). The headline was also read as "$1 trillion" although the figure depends on excluding Circle CCTP transfers ($1.02T without them, $1.21T with them).
**Decision:**
  1. Delete `mockData.ts`. `src/data/last-good.json` stores real reads, written by `scripts/snapshot-last-good.ts` only from a fully live read. A getter that falls back returns those rows labeled `cached` ("Last good") with their original date. A row with no stored value is left out and the page says "Unavailable".
  2. Add Stellar USDY to the top-holders pillar (stellar.expert holders API, keyless), next to Ethereum. Supply already covered 13 chains; `scripts/verify-supply.ts` checks it against explorers.
  3. The summary says "about $1T" and states the CCTP exclusion and both figures beside it.
**Consequences:**
  - No number on the dashboard is invented. A stale number is labeled with its date.
  - `last-good.json` goes stale until someone reruns the snapshot script. It adds no scheduled job.
  - USTB and TBILL have no free live source, so they always show their 2026-09-24 value as Last good.

## ADR-011: Weekly Flows from a Public Node, on Top of Stored Closed Weeks
**Date:** 2026-12-22
**Status:** Accepted, replaces the source in ADR-008
**Context:** Blockscout's keyless API now answers with a browser challenge (HTTP 403), so weekly flows had
  shown the October 26 read since then. Reading the full history from a node at render time would take
  hundreds of calls.
**Decision:** Keep closed weeks in `src/data/last-good.json` and read only later weeks, with `eth_getLogs`
  from ethereum.reth.rs in fixed 10,000-block windows. Weeks, events, USD fields and wallet counting do not change.
**Checks (2026-12-22):** the node returned the same counts, wallets and volumes as Blockscout for all 8
  (week, token) rows from 2026-09-28 to 2026-10-19.
**Consequences:**
  - The live range grows by about 5 windows a week until the snapshot script runs again
  - The live weeks come from one node. If it fails or drops block times, the page shows the last good series,
    but an answer that leaves logs out would show as a low live week
  - The snapshot script reads the same blocks from a second node (BlockPI, 5,000-block windows) and stores
    a week only if both returned the same logs
  - Reads stop at the finalized block, about 15 minutes behind, and rows carry that block's time
  - Dropped candidates: dRPC (100-block limit without a key), PublicNode (no old logs without a token)
  - Two nodes (this one and PublicNode) returned the same number of logs, 206, for the newest 10,000 blocks
  - Top holders are not fixed: Blockscout (403) and stellar.expert (402) both refuse, so they stay on their
    October 26 values. A node cannot list holders

## ADR-012 · Research release and operational observations

28 December 2026 · local candidate

Keep the historical issuance study separate from the operational dashboard. The website, A4 memo and evidence files share a content identifier. The Python audit recomputes weekly series independently of TypeScript. Cross-check all weeks and the signs of USDC and the five-asset sensitivity. Preserve original event buckets and expose the exact block comparison separately.

Use a single finalized cutoff for future captures. A failed collector must leave the prior version untouched. Save receipts privately and reject malformed ranges, duplicates with conflicting values and gaps in required observations. Review a candidate before adopting it. This supersedes the direct per-asset refresh workflow in ADR-009.

A source read can precede rendering. Report both times where available. Home, flows and metrics render on request with dated source caches. Use one observation identifier for equivalent inputs. Withhold monitored totals, shares and the Ondo comparison when coverage is incomplete. Retain explicit dates on saved weeks. The historical study does not need holder addresses.
