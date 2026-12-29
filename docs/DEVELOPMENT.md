# Development notes

How to collect new data, rebuild the historical study, run the browser checks and read `/api/metrics`. The [README](../README.md) covers install and tests.

## Collecting a candidate

Use `npm run capture -- 2026-10-19` with one completed Monday in UTC. The date is the exclusive event cutoff and the closing supply observation. The collector verifies finalized blocks and Monday boundaries, walks all filters, and checks supply and rate coverage. It retains private event checkpoints in `captures/`. These may contain wallet IDs. Keep them outside Git and public exports. Rerun the same date to resume after a failed read. Investigate a leftover lock before removing it. Checkpoint size and RPC availability determine runtime and disk use.

A successful run renames the staging directory to a dated review candidate with hashes. It cannot replace an existing release. Compare changes, missing chains, contract balances and dense log samples with a second provider before adoption. A successful provider response alone cannot establish log completeness. Adopt a reviewed release separately, with a new cutoff, frozen inputs, independent block evidence, tests, and narrative review. Preserve the old release.

## Rebuilding the historical study

Run `npm run research:build` with Python 3.11+ and rsvg-convert installed. The archive contains the original collection scripts for inspection. The current scripts collect future candidates. Use `python3 scripts/verify-release.py --print` after a production build to regenerate the PDF with Playwright Chromium. Run it again without the flag to verify downloads, accessibility and layout. The research package contains aggregate balances and event amounts without holder IDs. The operational dashboard separately shows public wallet observations.

## Browser checks

Use a separate environment with Python Playwright 1.63.0, Chromium, Poppler and axe-core 4.14.1. Set `CHROMIUM` to the executable and `AXE` to the local axe.min.js if using existing installations. The CI workflow shows exact setup. The offline browser test intercepts upstream reads to verify the stored fallback. Exercise live sources separately before deployment.

## Metrics API

The API retains operational holder rows. Use the historical study for address-free research distribution. Clients should handle nullable totals, shares and incomplete windows. Use `stats.eventCount` and `stats.avgEventSizeUsd` for decoded events. Multiple logs can belong to one transaction. Compare `snapshotId` before comparing different responses. Source observation timestamps, oracle read times, coverage and the rendering timestamp have distinct meanings.
