import type { Metadata } from 'next';
import { PageShell } from '@/components/ui/PageShell';
import { formatPercent, formatUsd } from '@/lib/format';
import { usdptEvidence } from '@/lib/usdpt';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'USDPT supply and reserve reports',
  description: 'Inspect a dated Solana mint reading and independently reported USDPT reserves.',
};

const utcDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const date = (value: string) => utcDate.format(new Date(value));
const tokens = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });

export default function UsdptPage() {
  const { mint, supply, reports } = usdptEvidence();
  const [whole, fraction] = tokens.format(supply.tokenAmount).split('.');
  const observations = reports.sort((a, b) => b.date.localeCompare(a.date));

  return (
    <PageShell brand={{ label: 'USDPT', href: '/usdpt' }}>
      <article className={styles.record}>
        <header className={styles.intro}>
          <h1 className="font-display">USDPT supply and reserves</h1>
          <p>
            Anchorage Digital Bank issues <a href="https://www.westernunion.com/global/en/digital-assets-stablecoin.html">Western Union’s dollar stablecoin</a> on Solana.
            The mint counts tokens. Only the reserve reports compare dollars held with tokens eligible for redemption.
          </p>
        </header>

        <section className={styles.entry} aria-labelledby="mint-heading">
          <div>
            <h2 id="mint-heading">Minted supply on Solana</h2>
            <time dateTime={supply.observedAt}>{date(supply.observedAt)} · {supply.observedAt.slice(11, 19)} UTC</time>
          </div>
          <div>
            <p className={`${styles.amount} font-display`}>
              {whole}{fraction && <span>.{fraction}</span>} <span>USDPT</span>
            </p>
            <p>Finalized slot {tokens.format(supply.finalizedSlot)}. This snapshot measures supply only. It cannot show cash pickups or payment volume.</p>
            <div className={styles.sources}>
              <a href={`https://explorer.solana.com/address/${mint}`}>View mint in Solana Explorer</a>
              <a href="https://solana.com/developers/docs/rpc/http/gettokensupply">Solana supply method</a>
            </div>
          </div>
        </section>

        <section className={styles.entry} aria-labelledby="reserves-heading">
          <div>
            <h2 id="reserves-heading">Anchorage reserve reports</h2>
            <a href="https://www.anchorage.com/platform/usdpt-reserve-attestations-anchorage-digital">Anchorage report archive</a>
          </div>
          <div>
            <p>Each attestation compares reserves with redeemable USDPT on the same day at $1 per token. <strong>These reports cannot establish current coverage.</strong></p>
            <table>
              <caption className="sr-only">USDPT reserves and redeemable tokens by attestation date</caption>
              <thead>
                <tr>
                  <th scope="col">Attestation</th>
                  {observations.map(({ date: day, url }) => (
                    <th key={day} scope="col">
                      <a href={url} aria-label={`Read the ${date(day)} attestation (PDF)`}>
                        <time dateTime={day}>{date(day)}</time> <span>PDF</span>
                      </a>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Reported reserves', values: observations.map((r) => formatUsd(r.reserveDollars)) },
                  { label: 'Redeemable USDPT', values: observations.map((r) => tokens.format(r.redeemableTokens)) },
                  { label: 'Difference at $1', values: observations.map((r) => formatUsd(r.differenceDollarsAtPar)) },
                  { label: 'Coverage at $1', values: observations.map((r) => formatPercent(r.coverageRatioAtPar)) },
                ].map(({ label, values }) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((value, i) => <td key={observations[i].date}>{value}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </article>
    </PageShell>
  );
}
