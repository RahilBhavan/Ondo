import type { Metadata } from 'next';
import { getWeeklyFlows } from '@/lib/weeklyFlows';
import { formatWeek } from '@/lib/flowStats';
import { FlowsExplorer } from '@/components/flows/FlowsExplorer';
import { FlowsMethodology } from '@/components/flows/FlowsMethodology';
import { FlowsShell } from '@/components/flows/FlowsShell';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Ondo instant flows',
  description: 'Weekly OUSG and USDY instant mint and redeem volume and wallets on Ethereum.',
};

export default async function FlowsPage() {
  const { rows, dataSource, queryUrl } = await getWeeklyFlows();
  const asOf = rows.reduce((max, r) => (r.asOf > max ? r.asOf : max), '');

  return (
    <FlowsShell>
      {asOf ? (
        <div className="space-y-6">
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm text-[var(--mute)]">
            <span>Blockscout · {dataSource === 'cached' ? 'Last good reading' : 'Read'} {formatWeek(asOf)} UTC</span>
            {queryUrl && <a className="underline underline-offset-4 hover:text-[var(--link)]" href={queryUrl}>OUSG event logs</a>}
          </p>
          <FlowsExplorer rows={rows} dataSource={dataSource} />
        </div>
      ) : (
        <p className="border-t border-[var(--hairline)] py-6">
          Blockscout event logs are unavailable. No earlier readings are stored.
        </p>
      )}
      <FlowsMethodology />
    </FlowsShell>
  );
}
