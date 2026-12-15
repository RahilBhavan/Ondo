import type { Metadata } from 'next';
import { PageShell } from '@/components/ui/PageShell';
import { formatPercent, formatUsd } from '@/lib/format';
import { usdptEvidence } from '@/lib/usdpt';

export const metadata: Metadata = {
  title: 'USDPT supply and reserve reports',
  description: 'Inspect a dated Solana mint reading and independently reported USDPT reserves.',
};

const utcDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const date = (value: string) => utcDate.format(new Date(value));
const tokens = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const heading = 'text-2xl font-semibold tracking-tight text-[color:var(--ink)]';
const link = 'text-[color:var(--ink)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--link)]';

export default function UsdptPage() {
  const { mint, supply, reports } = usdptEvidence();
  return (
    <PageShell brand={{ label: 'Stablecoin flows', href: '/issuance' }} links={[{ label: 'Ondo flows', href: '/flows' }]}>
      <header className="space-y-4 pt-10 md:pt-16">
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)] md:text-5xl">USDPT supply and reserves</h1>
        <p className="max-w-[44rem] text-lg">
          USDPT is Western Union’s dollar stablecoin on Solana, issued by Anchorage Digital Bank.
          The mint and reserve reports answer different questions and have their own observation dates.
        </p>
        <a className={link} href="https://www.westernunion.com/global/en/digital-assets-stablecoin.html">Western Union’s USDPT overview</a>
      </header>

      <section aria-labelledby="mint-heading" className="space-y-4 border-y border-[color:var(--hairline)] py-6">
        <h2 id="mint-heading" className={heading}>Minted supply on Solana</h2>
        <p className="break-all font-mono text-xl font-medium text-[color:var(--ink)] sm:text-3xl">{tokens.format(supply.tokenAmount)} USDPT</p>
        <p className="max-w-[44rem] text-sm text-[color:var(--mute)]">
          Snapshot observed on {date(supply.observedAt)} at finalized slot {tokens.format(supply.finalizedSlot)}.
          The mint reports how many tokens exist. Cash pickups, payment volume and reserve balances require other sources.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a className={link} href={`https://explorer.solana.com/address/${mint}`}>Open the mint in Solana Explorer</a>
          <a className={link} href="https://solana.com/developers/docs/rpc/http/gettokensupply">Solana supply method</a>
        </div>
      </section>

      <section aria-labelledby="reserves-heading" className="space-y-4 pb-12">
        <h2 id="reserves-heading" className={heading}>Anchorage reserve reports</h2>
        <p className="max-w-[44rem] text-sm text-[color:var(--mute)]">
          Each row compares reported reserve dollars with reported redeemable tokens on the same date at $1 per token.
          These historical reports cannot establish current reserve coverage.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((report) => (
            <article key={report.date} className="space-y-4 rounded-lg border border-[color:var(--hairline)] bg-[var(--canvas)] p-4 sm:p-5">
              <h3 className="font-semibold text-[color:var(--ink)]">{date(report.date)}</h3>
              <dl className="divide-y divide-[color:var(--hairline)] border-y border-[color:var(--hairline)] text-sm">
                {[
                  { label: 'Redeemable tokens', value: tokens.format(report.redeemableTokens) },
                  { label: 'Reported reserves', value: formatUsd(report.reserveDollars) },
                  { label: 'Difference at $1 per token', value: formatUsd(report.differenceDollarsAtPar) },
                  { label: 'Coverage at $1 per token', value: formatPercent(report.coverageRatioAtPar) },
                ].map(({ label, value }) => (
                  <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                    <dt>{label}</dt>
                    <dd className="font-mono text-[color:var(--ink)]">{value}</dd>
                  </div>
                ))}
              </dl>
              <a className={`${link} text-sm`} href={report.url}>Read the {date(report.date)} attestation</a>
            </article>
          ))}
        </div>
        <a className={`${link} text-sm`} href="https://www.anchorage.com/platform/usdpt-reserve-attestations-anchorage-digital">See Anchorage’s report archive</a>
      </section>
    </PageShell>
  );
}
