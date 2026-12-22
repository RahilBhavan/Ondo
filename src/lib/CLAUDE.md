# Data Layer Conventions

## Types
- All data shapes defined in `types.ts` — import from there, never inline types
- Every data object extends `Sourced` (dataSource, asOf, source fields)
- `DataSource` is always one of: `'live' | 'estimated' | 'cached'`

## Last Good Values
- No mock data. A failed read falls back to `src/data/last-good.json` (via `lastGood.ts`), labeled `cached`, keeping the original `asOf`
- Only `scripts/snapshot-last-good.ts` writes that file, and only from rows that came back live. Never hand-edit a number into it
- A getter with no stored row returns no row; the page says the value is unavailable

## Flow Events
- `flowEvents.ts` reads InstantManager logs with `eth_getLogs` from a keyless public node (ADR-011), decodes them with viem, and groups them by week
- Only weeks after the stored series are read; closed weeks come from `last-good.json`. Run `scripts/snapshot-last-good.ts` now and then to keep the live range short
- Same definition as `queries/mint_redeem_volume.sql`; keep the two in sync
- `uniqueLogs()` counts each log once per contract (transaction hash + log index) and throws on conflicting copies; never dedupe by wallet or amount
- Finished 10,000-block windows cache for a week, the newest for 1hr. Do not widen `WINDOW` without comparing counts against a smaller one: some nodes silently drop logs on wide ranges
- Blockscout's API answers with a browser challenge (HTTP 403) since late 2026; do not try to get around it
- Routescan's Etherscan-style API is not a substitute: its address filter drops some legacy OUSG logs (ADR-008)

## Address Registry
- `addressRegistry.ts` maps checksummed addresses to institution names
- `resolveAddress()` returns name or truncated address for unknowns
- `isProtocolAddress()` filters out Ondo infrastructure from TVL calculations
