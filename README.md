# USDC net issuance turns negative when you exclude bridges

[![CI](https://github.com/RahilBhavan/Ondo/actions/workflows/ci.yml/badge.svg)](https://github.com/RahilBhavan/Ondo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**Live:** <a href="https://usdc.rahilbhavan.com">usdc.rahilbhavan.com</a> · <a href="https://ondo-nexus.vercel.app">Ondo flows dashboard</a>

<a href="https://usdc.rahilbhavan.com"><img src="docs/hero.png" alt="Weekly USDC mints and burns on Ethereum, January 2023 to October 2026. The running total ends at +$6.74B with Circle's bridge counted and −$23.68B with it left out, a difference of $30.42B."></a>

Ethereum's weekly records show +$6.74B of net USDC issuance from 1 January 2023 through 18 October 2026. Leave out Circle's cross-chain transfers (CCTP) and the same records show −$23.68B. Leaving bridges out is a choice of definition, not a correction: count them to track USDC supply on Ethereum, leave them out to look at other mints and burns. Neither total measures demand.

| Read it in | Start here |
|---|---|
| 30 seconds | [Research note](https://usdc.rahilbhavan.com) with the interactive figure |
| 3 minutes | [One-page PDF memo](https://www.rahilbhavan.com/research/usdc/memo.pdf) |
| 30 minutes | [Full study](https://www.rahilbhavan.com/research/usdc/study), with [methods](public/research/source/README.txt) and [weekly records](public/research/source/issuance.json) |

**How this fits the wider dashboard.** The repository began as a dashboard for Ondo's OUSG and USDY tokens, which is where its name comes from. It then applied the same mint-and-burn measurement to USDC, USDT, PYUSD and BUIDL. The USDC finding is one result from that six-asset dataset. The study is frozen; the dashboard's Ondo pages keep reading live sources.

## Results

### USDC, with and without the bridge

| Measure | Mints | Burns | Net |
|---|---:|---:|---:|
| Bridge counted | $531.83B | $525.08B | +$6.74B |
| Circle bridge (CCTP) only | $111.28B | $80.86B | +$30.42B |
| Bridge left out | $420.54B | $444.23B | −$23.68B |

Source: the USDC row of [`coverage.csv`](public/research/source/coverage.csv). Figures are rounded separately.

### All six assets, bridge left out

From the dated snapshot in `src/data/issuance.json` (event logs read 2026-10-25, Ethereum only, 1 Jan 2023 through 18 Oct 2026, first week partial):

| Asset | Mints | Redemptions | Net |
|-------|------:|------------:|----:|
| USDC | $420.5B | $444.2B | −$23.7B |
| USDT | $82.8B | $26.1B | $56.7B |
| PYUSD | $19.2B | $17.3B | $1.8B |
| BUIDL | $2.3B | $2.1B | $195.9M |
| OUSG | $1.3B | $748.5M | $598.5M |
| USDY | $250.1M | $68.8M | $181.3M |
| **Five issuers** | **$526.3B** | **$490.5B** | **$35.8B** |

- The original extractor counted 3,217,426 events including the partial final week, before exclusions (the `audit` counts in `src/data/issuance.json`). The snapshot stores weekly aggregates.
- The five issuers total about $1T of mints and redemptions: $1.02T after removing $192.1B of Circle CCTP transfers, $1.21T if they were counted (`grossUsd` and `grossWithCctpUsd` in `src/lib/issuance.ts`). The tracker excludes CCTP so that moves between chains do not count as issuance; that is a definition, and the table above shows both. It also excludes Paxos's mistaken 300 trillion PYUSD mint and its burn on 2025-10-15.
- In the 2024 easing episode (Sep to Dec 2024, 100 bp), USDC and USDT net issuance ran above their own norm (+0.5σ each), and BUIDL and OUSG ran below theirs (−0.2σ and −0.3σ). The 2025 episode (Sep to Dec 2025, 75 bp) only partly repeated it. With two episodes this is descriptive, not evidence of cause. `/summary` renders these figures from `src/lib/issuance.ts`.
- Historical reconciliation in [the study](https://www.rahilbhavan.com/research/usdc/study). For USDC and PYUSD, aligned weekly net including CCTP differs from contract changes by under $5 per token series. Exact block changes less DefiLlama circulating changes remain unexplained at −$514.84M USDC and +$21.29M PYUSD.

![The /summary page: Fed rate cuts lined up with stronger USDC and USDT issuance and weaker BUIDL and OUSG issuance in 2024, but the 2025 easing episode only partly repeated the pattern](docs/img/summary.png)

## How it works

- **Ondo flows (`/`, `/flows`).** `src/lib/flowEvents.ts` reads the InstantManager logs from a keyless public node, decodes them with viem and groups them by Monday-UTC week. It reads two contracts live, the current OUSG manager and the USDY manager; the legacy OUSG manager (Apr 2024 to Apr 2025) is only in the stored series. Reads stop at the finalized block. The live weeks come from one node; the snapshot script stores a week only after a second node returns the same logs. Weeks that had closed at the last snapshot come from `src/data/last-good.json`; later weeks are read live and refresh hourly. `queries/mint_redeem_volume.sql` holds the same definition in Dune SQL as a written reference.
- **Home page pillars.** `src/lib/chainSupply.ts` reads total supply on 13 chains and prices it with the Ethereum `OndoOracle`. `src/lib/topHolders.ts` reads Ethereum holders from Blockscout and Stellar USDY holders from stellar.expert. `src/lib/benchmark.ts` reads BUIDL from DefiLlama's stablecoin series and the Ondo row from the on-chain total; Superstate and OpenEden TVL have no free live source and stay labeled snapshots. When a source fails, each getter returns its last good rows from `src/data/last-good.json`, labeled **last good** with the date of the original read. A row with no stored value is left out. `scripts/snapshot-last-good.ts` refreshes that file from the live sources; `scripts/verify-supply.ts` compares the supply reads with independent explorers.
- **Stablecoin flows (`/issuance`, `/summary`).** `scripts/backfill-issuance.mjs` reads `eth_getLogs` from Tenderly's public mainnet gateway in adaptive block windows. `scripts/backfill-context.mjs` adds DefiLlama supply by chain and the FRED `DFEDTARU` rate. The capture command stages all three inputs for review. The pages read these snapshots through `src/lib/issuance.ts`, not on each request.
- `/api/metrics` returns the same data as JSON.

## Run it

Prerequisites: Node.js 20 or later (CI uses 20) and npm. No API keys are needed. Every data source is public and keyless.

```bash
npm ci
npm run lint
npx tsc --noEmit
npm test
npm run dev        # serves on port 3000; the deployed copy is ondo-nexus.vercel.app
```

Run `npm test` for offline calculations, simulated outages and capture integrity. Run `npm run research:check` to reproduce the study in a temporary directory and compare the CSVs, figures, source bytes and archive. See [the study](https://www.rahilbhavan.com/research/usdc/study) and [reproduction record](public/research/source/README.txt).

## Repository layout

```
src/app/          Pages (/, /flows, /issuance, /summary) and /api/metrics
src/components/   Dashboard charts, issuance figures and UI atoms
src/lib/          Data getters, types, last-good fallbacks and *.check.ts self-checks
public/research/  The frozen historical study, its memo and evidence files
src/data/         Dated snapshots: the stablecoin flows tracker and the last good values
scripts/          Backfill and snapshot scripts that write src/data/*.json, and the supply cross-check
queries/          Metric definitions in Dune SQL (reference; the app does not call Dune)
docs/             Methodology, contract research, decisions and the study guide
.claude/          Claude Code agents, commands and the live-pillar skill
```

`.mcp.json` connects the Dune MCP server for ad hoc SQL and reads `DUNE_API_KEY` from your environment. The app does not use it.

## Documentation

- [docs/METHODOLOGY.md](docs/METHODOLOGY.md): how each number is sourced, computed and labeled, pillar by pillar.
- [docs/CONTRACT_RESEARCH.md](docs/CONTRACT_RESEARCH.md): Ondo contract addresses, event schemas and why Ondo Nexus has no contracts of its own.
- [docs/DECISIONS.md](docs/DECISIONS.md): architecture decision records, from Dune to event logs to precomputed snapshots.
- [docs/BLOCKERS.md](docs/BLOCKERS.md): open blockers and how past ones were resolved.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): collecting new data, rebuilding the study, browser checks and the metrics API.
- [docs/textbook/index.html](docs/textbook/index.html): a printable study guide to the stablecoin flows tracker, built from the same snapshots.

## Sources

- **Ondo flows.** InstantManager event logs from a [public Ethereum node](https://ethereum.reth.rs/rpc) (keyless), read at render time and cached for one hour, on top of a stored series of closed weeks. Full history from Apr 2024 (OUSG) and Dec 2025 (USDY).
- **Chain supply and price.** public RPCs and chain APIs on 13 chains, priced with `OndoOracle` on Ethereum. The per-chain table is in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).
- **Holders.** Blockscout token holders API for Ethereum (OUSG, USDY) and the stellar.expert asset holders API for Stellar USDY.
- **Benchmark.** [DefiLlama](https://defillama.com) TVL per product, plus redemption terms quoted from each issuer's docs.
- **Stablecoin flows.** Ethereum event logs through Tenderly's public gateway, DefiLlama stablecoin supply and FRED `DFEDTARU`. The original capture is frozen as dated JSON in `src/data/`, with context captured 2026-10-24 and events captured 2026-10-25.
- **Last good values.** `src/data/last-good.json` holds real reads from the sources above, written on 2026-10-26 (Superstate USTB and OpenEden TBILL rows date from 2026-09-24).

## Scope and limits

- The USDC totals describe events on Ethereum only. They do not identify buyers or give a reason for the change.
- Independent project. It is not affiliated with or endorsed by Ondo Finance, Circle, Tether, PayPal, Paxos, BlackRock or Securitize.
- Ondo Nexus has no contracts of its own. The dashboard uses OUSG and USDY InstantManager activity as its on-chain proxy ([ADR-003](docs/DECISIONS.md)).
- It counts instant mints and redemptions only. Secondary transfers, DEX trades and bridged balances are out of scope.
- Gross flows are Ethereum only. Ethereum logs omit other networks. The rate comparison uses reported balances across chains for the three stablecoins.
- The stablecoin data are historical snapshots from October 24–25, 2026. They describe that period only.
- The rate-cut comparison covers two easing episodes, so it is descriptive only.
- On 2026-10-21, DefiLlama's `/tvl/<slug>` endpoint returned `0` for all four benchmark products. The USTB and TBILL rows therefore show their 2026-09-24 last good value, labeled **last good**.

## License

[MIT](LICENSE). The license covers this project's code, not third-party data from Blockscout, DefiLlama, FRED or the issuers.

Part of [Rahil Bhavan's projects](https://github.com/RahilBhavan).
