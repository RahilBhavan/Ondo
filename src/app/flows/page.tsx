import { FLOW_CONTRACTS } from '@/lib/flowEvents';
import { combinedSource } from '@/lib/dataSource';
import type { Metadata } from 'next';
import { getWeeklyFlows } from '@/lib/weeklyFlows';
import { formatWeek } from '@/lib/flowStats';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { FlowsExplorer } from '@/components/flows/FlowsExplorer';
import { FlowsMethodology } from '@/components/flows/FlowsMethodology';
import { FlowsShell } from '@/components/flows/FlowsShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ondo instant flows',
  description: 'Weekly OUSG and USDY instant mint and redeem volume and wallets on Ethereum.',
};

export default async function FlowsPage() {
  // Direct call, no fetch-to-self (see src/app/page.tsx).
  const { rows } = await getWeeklyFlows();
  const dataSource = combinedSource(rows);
  const dates = rows.map(r => r.asOf).sort();
  const asOf = dates.at(-1);

  return (
    <FlowsShell>
      <section className="space-y-4 pt-10 md:pt-16">
        <h1 className="max-w-[880px] text-[32px] font-semibold leading-[1.15] tracking-[-1.28px] text-[color:var(--ink)] md:text-[48px] md:leading-[48px] md:tracking-[-2.4px]">
          Weekly instant subscriptions and redemptions
        </h1>
        <p className="max-w-[640px] text-lg text-[color:var(--body)]">
          OUSG and USDY on Ethereum, from InstantManager Subscription and Redemption events.
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[color:var(--mute)]">
          <DataSourceBadge source={dataSource} asOf={dates[0]} />
          {asOf && dates[0] !== asOf && <span>through {formatWeek(asOf)} · {rows.filter(r=>r.dataSource==='cached').length} stored rows</span>}
          {FLOW_CONTRACTS.map(c => <a key={c.address} className="underline" href={`https://etherscan.io/address/${c.address}#events`}>{c.token}{c.retired ? ' legacy' : ''} events</a>)}
        </p>
      </section>

      {rows.length === 0 ? (
        <p className="rounded-[8px] border border-[color:var(--hairline)] bg-[var(--canvas)] px-6 py-10 text-sm text-[color:var(--body)]">
          Unavailable: the event-log source did not respond and no last good series is stored.
        </p>
      ) : (
        <FlowsExplorer rows={rows} dataSource={dataSource} />
      )}

      <FlowsMethodology />

      <footer className="border-t border-[color:var(--hairline)] py-8 text-sm text-[color:var(--mute)]">
        Data from Ethereum event logs, read from a public node. Source on{' '}
        <a href="https://github.com/RahilBhavan/Ondo" className="text-[color:var(--link)] underline">
          GitHub
        </a>
        .
      </footer>
    </FlowsShell>
  );
}
