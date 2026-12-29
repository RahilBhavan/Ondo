/**
 * Weekly instant mint/redeem flows (Pillar 2) from InstantManager event logs on Ethereum.
 *
 * Same definition as queries/mint_redeem_volume.sql (the original Dune query), computed here
 * from eth_getLogs on a keyless public node (ADR-011: Blockscout's API now answers with a
 * browser challenge).
 *   - OUSG InstantManager and USDY InstantManager: Subscription / Redemption,
 *     USD value = depositUSDValue / redemptionUSDValue (1e18)
 *   - Legacy OUSG InstantManager: InstantMint[Rebasing]OUSG / InstantRedemption[Rebasing]OUSG,
 *     USD value = USDC amount in/out (1e6, USDC at $1). No events since Apr 2025, so its weeks
 *     come only from the stored series.
 * The rebasing events on the current contracts fire alongside Subscription / Redemption
 * and are skipped. Week = Monday 00:00 UTC of the block time.
 *
 * Only weeks after the stored series are read. Closed weeks never change, and the full history
 * would take hundreds of calls. Reads stop at the finalized block, and that block's time (not the
 * clock) dates the rows, so a week counts as complete only once the chain has finalized past it.
 * Windows are fixed 10,000-block ranges, so a finished window caches for a week and only the newest
 * one is read again each hour. Any failure throws and the caller falls back to the last good series.
 *
 * A node can answer 200 and leave logs out, which one source cannot reveal. Pages show the live
 * weeks from one node; before scripts/snapshot-last-good.ts stores a week for good, `confirm`
 * reads the same blocks from a second node and throws unless both returned the same logs.
 */

import { decodeEventLog, getAddress, parseAbi, toEventSelector, type Hex } from 'viem';
import { mondayOf } from './flowStats';
import type { FlowEvent, WeeklyFlow } from './types';

type Token = FlowEvent['token'];

/** Keyless, serves logs older than 128 blocks, and stamps each log with its block time. */
export const LOGS_RPC = 'https://ethereum.reth.rs/rpc';
const TIMEOUT_MS = 20_000;
/** Largest range the node was checked at. */
export const WINDOW = 10_000;
/** Second node for `confirm`, and the largest range it was checked at. */
export const CONFIRM_RPC = 'https://ethereum.public.blockpi.network/v1/rpc/public';
const CONFIRM_WINDOW = 5_000;
const FINAL_REVALIDATE_S = 7 * 24 * 3600;
const LATEST_REVALIDATE_S = 3600;
/** Block 26,000,000 was mined on 2026-09-17; used only to estimate where a week starts. */
const ANCHOR = { block: 26_000_000, ms: Date.parse('2026-09-17T00:00:00Z') };

export const FLOW_ABI = parseAbi([
  'event Subscription(address indexed subscriber, bytes32 indexed subscriberId, uint256 rwaAmount, address depositToken, uint256 depositAmount, uint256 depositUSDValue, uint256 fee)',
  'event Redemption(address indexed redeemer, bytes32 indexed redeemerId, uint256 rwaAmount, address receivingToken, uint256 receiveTokenAmount, uint256 redemptionUSDValue, uint256 fee)',
  'event InstantMintOUSG(address indexed sender, uint256 usdcAmountIn, uint256 ousgAmountOut)',
  'event InstantMintRebasingOUSG(address indexed sender, uint256 usdcAmountIn, uint256 ousgAmountOut, uint256 rousgAmountOut)',
  'event InstantRedemptionOUSG(address indexed sender, uint256 ousgAmountIn, uint256 usdcAmountOut)',
  'event InstantRedemptionRebasingOUSG(address indexed sender, uint256 rousgAmountIn, uint256 ousgAmountIn, uint256 usdcAmountOut)',
]);

type EventName = (typeof FLOW_ABI)[number]['name'];

/** Which side each event counts as, and which fields hold the wallet and the USD value. */
const RULES: Record<EventName, { kind: FlowEvent['kind']; wallet: string; usd: string; decimals: number }> = {
  Subscription: { kind: 'mint', wallet: 'subscriber', usd: 'depositUSDValue', decimals: 18 },
  Redemption: { kind: 'redeem', wallet: 'redeemer', usd: 'redemptionUSDValue', decimals: 18 },
  InstantMintOUSG: { kind: 'mint', wallet: 'sender', usd: 'usdcAmountIn', decimals: 6 },
  InstantMintRebasingOUSG: { kind: 'mint', wallet: 'sender', usd: 'usdcAmountIn', decimals: 6 },
  InstantRedemptionOUSG: { kind: 'redeem', wallet: 'sender', usd: 'usdcAmountOut', decimals: 6 },
  InstantRedemptionRebasingOUSG: { kind: 'redeem', wallet: 'sender', usd: 'usdcAmountOut', decimals: 6 },
};

export const topic0 = (name: EventName): Hex =>
  toEventSelector(FLOW_ABI.find((e) => e.name === name)!);

interface FlowContract {
  token: Token;
  address: `0x${string}`;
  events: EventName[];
  /** No events since Apr 2025: only in the stored series, never read. */
  retired?: boolean;
}

export const FLOW_CONTRACTS: FlowContract[] = [
  { token: 'OUSG', address: '0x93358db73B6cd4b98D89c8F5f230E81a95c2643a', events: ['Subscription', 'Redemption'] },
  {
    token: 'OUSG',
    address: '0x2826989983e3a66F0622132D019c2Ae173eb6A43',
    events: ['InstantMintOUSG', 'InstantMintRebasingOUSG', 'InstantRedemptionOUSG', 'InstantRedemptionRebasingOUSG'],
    retired: true,
  },
  { token: 'USDY', address: '0xa42613C243b67BF6194Ac327795b926B4b491f15', events: ['Subscription', 'Redemption'] },
];

/** Source link for a token's live rows: its current InstantManager's events on Etherscan. */
export function flowsSourceUrl(token: Token): string {
  const contract = FLOW_CONTRACTS.find((c) => c.token === token && !c.retired)!;
  return `https://etherscan.io/address/${contract.address}#events`;
}

/** One event log (fields used here). */
export interface FlowLog {
  topics: (string | null)[];
  data: string;
  block_number: number;
  /** ISO 8601, UTC */
  block_timestamp: string;
  index: number;
  transaction_hash: string;
  block_hash?: string;
}

/**
 * Drop repeated deliveries of the same log. Windows are read at different times, so guard against overlap.
 * Pass logs from one contract only: transaction hash + log index then identifies an event, and two
 * equal amounts from one wallet still count twice. Throws when two copies disagree, or when one
 * transaction appears in two blocks (windows read on both sides of a chain reorganization): there is no
 * way to tell here which is right, so the caller shows the last good series instead.
 */
export function uniqueLogs(logs: FlowLog[]): FlowLog[] {
  const seen = new Map<string, string>();
  const blocks = new Map<string, string>();
  return logs.filter((l) => {
    const tx = l.transaction_hash.toLowerCase();
    const block = `${l.block_number}|${l.block_hash?.toLowerCase() ?? ''}`;
    if ((blocks.get(tx) ?? block) !== block) throw new Error(`transaction ${tx} appears in two blocks`);
    blocks.set(tx, block);
    const key = `${tx}|${l.index}`;
    const payload = JSON.stringify([l.topics, l.data, l.block_timestamp]).toLowerCase();
    const earlier = seen.get(key);
    if (earlier !== undefined && earlier !== payload) throw new Error(`conflicting copies of log ${key}`);
    seen.set(key, payload);
    return earlier === undefined;
  });
}

/** Decode one log into a FlowEvent. Throws on an unknown topic or malformed log. */
export function decodeFlowLog(log: FlowLog, token: Token): FlowEvent {
  const topics = log.topics.filter((t): t is string => typeof t === 'string') as [Hex, ...Hex[]];
  const { eventName, args } = decodeEventLog({ abi: FLOW_ABI, topics, data: log.data as Hex, strict: true });
  const rule = RULES[eventName];
  const a = args as Record<string, unknown>;
  const raw = a[rule.usd];
  if (typeof raw !== 'bigint') throw new Error(`${eventName} has no ${rule.usd}`);
  if (Number.isNaN(Date.parse(log.block_timestamp))) {
    throw new Error(`bad block_timestamp ${log.block_timestamp} in ${log.transaction_hash}`);
  }
  return {
    token,
    kind: rule.kind,
    wallet: getAddress(a[rule.wallet] as string),
    // Same as the SQL: CAST(x AS DOUBLE) / 1e18 (or 1e6).
    usd: Number(raw) / 10 ** rule.decimals,
    week: mondayOf(log.block_timestamp),
  };
}

/** Group events by (week, token), as the SQL does. Pure: covered by weeklyFlows.check.ts. */
export function aggregateWeekly(events: FlowEvent[], asOf: string): WeeklyFlow[] {
  const groups = new Map<string, { row: WeeklyFlow; minters: Set<string>; redeemers: Set<string> }>();
  for (const e of events) {
    const key = `${e.week}|${e.token}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        row: {
          week: e.week,
          token: e.token,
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
          source: flowsSourceUrl(e.token),
        },
        minters: new Set(),
        redeemers: new Set(),
      };
      groups.set(key, g);
    }
    if (e.kind === 'mint') {
      g.row.mintVolumeUsd += e.usd;
      g.row.mintCount += 1;
      g.minters.add(e.wallet);
    } else {
      g.row.redeemVolumeUsd += e.usd;
      g.row.redeemCount += 1;
      g.redeemers.add(e.wallet);
    }
  }
  return [...groups.values()]
    .map(({ row, minters, redeemers }) => ({
      ...row,
      netFlowUsd: row.mintVolumeUsd - row.redeemVolumeUsd,
      uniqueMinters: minters.size,
      uniqueRedeemers: redeemers.size,
      uniqueWallets: new Set([...minters, ...redeemers]).size,
    }))
    .sort((a, b) => a.week.localeCompare(b.week) || a.token.localeCompare(b.token));
}

interface RpcLog {
  address: string;
  topics: string[];
  data: string;
  blockNumber: string;
  blockHash: string;
  blockTimestamp?: string;
  logIndex: string;
  transactionHash: string;
}

/** Window fetches in flight at once, per process. */
const MAX_CONCURRENT = 4;

async function rpc<T>(url: string, method: string, params: unknown[], revalidate: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      next: { revalidate },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 429 && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 5_000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
    const body = (await res.json()) as { result?: T; error?: { message?: string } };
    if (body.error || body.result === undefined || body.result === null) {
      throw new Error(`${method}: ${body.error?.message ?? 'no result'}`);
    }
    return body.result;
  }
}

const hex = (n: number) => `0x${n.toString(16)}`;

function toFlowLog(l: RpcLog): FlowLog {
  // Without a block time the event cannot be put in a week.
  if (!l.blockTimestamp) throw new Error(`log without blockTimestamp in ${l.transactionHash}`);
  return {
    topics: l.topics,
    data: l.data,
    block_number: Number(l.blockNumber),
    block_hash: l.blockHash,
    block_timestamp: new Date(Number(l.blockTimestamp) * 1000).toISOString(),
    index: Number(l.logIndex),
    transaction_hash: l.transactionHash,
  };
}

/**
 * A window start at or before the first block of `monday`. Slots are 12s and some are missed, so
 * the time estimate runs ahead of the real block; 2% slack covers that and the caller checks it.
 */
function startBlock(monday: string): number {
  const blocks = (Date.parse(`${monday}T00:00:00Z`) - ANCHOR.ms) / 12_000;
  return Math.floor((ANCHOR.block + blocks - Math.abs(blocks) * 0.02 - WINDOW) / WINDOW) * WINDOW;
}

export interface FlowEventsLoad {
  events: FlowEvent[];
  /** Time of the finalized block the read stopped at, ISO 8601 */
  asOf: string;
  /** Log windows read */
  calls: number;
  block: number;
}

/** Every counted contract's logs in [start, end], read in fixed windows of `size` blocks. */
async function readLogs(url: string, size: number, start: number, end: number): Promise<RpcLog[]> {
  const contracts = FLOW_CONTRACTS.filter((c) => !c.retired);
  const filter = {
    address: contracts.map((c) => c.address),
    topics: [[...new Set(contracts.flatMap((c) => c.events))].map(topic0)],
  };
  const starts: number[] = [];
  for (let b = start; b <= end; b += size) starts.push(b);
  const parts: RpcLog[][] = starts.map(() => []);
  let next = 0;
  await Promise.all(
    Array.from({ length: MAX_CONCURRENT }, async () => {
      while (next < starts.length) {
        const i = next++;
        const to = starts[i] + size - 1;
        parts[i] = await rpc<RpcLog[]>(
          url,
          'eth_getLogs',
          [{ ...filter, fromBlock: hex(starts[i]), toBlock: hex(Math.min(to, end)) }],
          to <= end ? FINAL_REVALIDATE_S : LATEST_REVALIDATE_S
        );
      }
    })
  );
  return parts.flat();
}

/** One log's place on the chain and content, for comparing two nodes. */
const logKey = (l: RpcLog) =>
  JSON.stringify([l.address, l.blockHash, l.transactionHash, Number(l.logIndex), l.topics, l.data]).toLowerCase();

async function loadFlowEvents(monday: string, confirm: boolean): Promise<FlowEventsLoad> {
  const head = await rpc<{ number: string; timestamp: string }>(
    LOGS_RPC,
    'eth_getBlockByNumber',
    ['finalized', false],
    LATEST_REVALIDATE_S
  );
  const end = Number(head.number);
  const start = startBlock(monday);
  const first = await rpc<{ timestamp: string }>(LOGS_RPC, 'eth_getBlockByNumber', [hex(start), false], FINAL_REVALIDATE_S);
  if (Number(first.timestamp) * 1000 > Date.parse(`${monday}T00:00:00Z`)) {
    throw new Error(`block ${start} is after ${monday}, so the first week would be incomplete`);
  }

  const logs = await readLogs(LOGS_RPC, WINDOW, start, end);
  if (confirm) {
    const mine = new Set(logs.map(logKey));
    const theirs = new Set((await readLogs(CONFIRM_RPC, CONFIRM_WINDOW, start, end)).map(logKey));
    const differ = [...mine].filter((k) => !theirs.has(k)).length + [...theirs].filter((k) => !mine.has(k)).length;
    if (differ > 0) throw new Error(`the two nodes disagree on ${differ} logs in blocks ${start} to ${end}`);
  }
  const events = FLOW_CONTRACTS.filter((c) => !c.retired).flatMap((c) =>
    uniqueLogs(logs.filter((l) => l.address.toLowerCase() === c.address.toLowerCase()).map(toFlowLog))
      .map((l) => decodeFlowLog(l, c.token))
      .filter((e) => e.week >= monday)
  );
  return { events, block: end, asOf: new Date(Number(head.timestamp) * 1000).toISOString(), calls: Math.ceil((end - start + 1) / WINDOW) };
}

const inflight = new Map<string, Promise<FlowEventsLoad>>();

/**
 * Every counted event from `monday` (YYYY-MM-DD, UTC) to the finalized block. Concurrent callers in
 * one process (a build prerenders several routes) share one in-flight load; the memo clears when it
 * settles. `confirm` also requires a second node to return the same logs.
 */
export function fetchFlowEvents(monday: string, confirm = false): Promise<FlowEventsLoad> {
  const key = `${monday}|${confirm}`;
  let load = inflight.get(key);
  if (!load) {
    load = loadFlowEvents(monday, confirm).finally(() => inflight.delete(key));
    inflight.set(key, load);
  }
  return load;
}
