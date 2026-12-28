export type Observation = { asset: string; week: string; chain: string; supplyUsd: number };
const weekMs = 604800000;

/** One pass over the rows. A missing chain is unknown, never an observed zero. */
export function indexSupply(rows: Observation[]) {
  const totals = new Map<string, Map<string, number>>();
  const byChain = new Map<string, Map<string, number>>();
  for (const {asset, week, chain, supplyUsd} of rows) {
    if (!Number.isSafeInteger(supplyUsd) || supplyUsd < 0 || new Date(week).getUTCDay() !== 1)
      throw new Error('Invalid Monday observation ' + week);
    const key = asset + ':' + chain;
    const balances = byChain.get(key) ?? new Map<string,number>();
    if (balances.has(week)) throw new Error('Duplicate supply row ' + key + ' ' + week);
    balances.set(week,supplyUsd);
    byChain.set(key,balances);
    const sums = totals.get(asset) ?? new Map<string,number>();
    sums.set(week,(sums.get(week) ?? 0) + supplyUsd);
    totals.set(asset,sums);
  }
  const gaps = new Map<string,string[]>();
  for (const [key, observations] of byChain) {
    const dates = [...observations.keys()].sort();
    for (let i=1;i<dates.length;i++) {
      for(let t=Date.parse(dates[i-1])+weekMs;t<Date.parse(dates[i]);t+=weekMs) {
        const id = key.split(':')[0] + ':' + new Date(t).toISOString().slice(0,10);
        gaps.set(id,[...(gaps.get(id) ?? []), key.slice(key.indexOf(':')+1)]);
      }
    }
  }
  function changes(asset: string, through: string) {
    const sums = totals.get(asset);
    if (!sums) throw new Error('Missing asset ' + asset);
    const dates = [...sums.keys()].sort();
    const result: {week: string; net: number}[] = [];
    for (const week of dates) {
      if (week > through) break;
      const next = new Date(Date.parse(week)+weekMs).toISOString().slice(0,10);
      if (!sums.has(next)) throw new Error('Missing Monday ' + next + ' for ' + asset);
      if (sums.get(week) === 0 && !result.length) continue;
      result.push({week,net:sums.get(next)!-sums.get(week)!});
    }
    return result;
  }
  function balance(asset:string,chain:string,week:string) {
    return byChain.get(asset+':'+chain)?.get(week) ?? null;
  }
  return {totals, gaps, changes, balance};
}
