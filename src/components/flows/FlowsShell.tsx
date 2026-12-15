import { PageShell } from '@/components/ui/PageShell';

export function FlowsShell({ children }: { children: React.ReactNode }) {
  return (
    <PageShell brand={{ label: 'Instant flows', href: '/flows' }} links={[{ label: 'Methodology', href: '#methodology' }]}>
      <div className="space-y-4 pt-8 md:pt-12">
        <header className="space-y-3">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,5rem)] leading-[1.02] font-black tracking-[-0.045em] text-[var(--ink)]">
            Instant flows
          </h1>
          <p className="text-lg">Weekly OUSG and USDY mints and redemptions through Ondo’s InstantManager contracts on Ethereum.</p>
        </header>
        {children}
      </div>
    </PageShell>
  );
}
