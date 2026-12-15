const CONTRACTS = [
  { label: 'OUSG InstantManager', address: '0x93358db73B6cd4b98D89c8F5f230E81a95c2643a' },
  { label: 'OUSG InstantManager (legacy, Apr 2024 to Apr 2025)', address: '0x2826989983e3a66F0622132D019c2Ae173eb6A43' },
  { label: 'USDY InstantManager', address: '0xa42613C243b67BF6194Ac327795b926B4b491f15' },
];

const code = 'font-mono text-sm text-[color:var(--ink)]';

/** Same facts as MethodologyDrawer (Pillar 2) and docs/METHODOLOGY.md; keep them in sync. */
export function FlowsMethodology() {
  return (
    <section id="methodology" aria-labelledby="methodology-heading" className="scroll-mt-20 space-y-6 mt-12 border-t border-[var(--ink)] pt-6">
      <h2
        id="methodology-heading"
        className="font-display text-3xl font-black tracking-tight text-[color:var(--ink)]"
      >
        Methodology
      </h2>
      <dl className="grid gap-x-6 gap-y-2 md:gap-y-6 [&_dt]:mt-4 md:[&_dt]:mt-0 text-[17px] leading-relaxed text-[color:var(--body)] md:grid-cols-[180px_minmax(0,65ch)] [overflow-wrap:anywhere]">
        <dt className="font-semibold text-[color:var(--ink)]">Contracts</dt>
        <dd className="min-w-0">
          <ul className="space-y-2">
            {CONTRACTS.map((c) => (
              <li key={c.address}>
                {c.label} on Ethereum<br />
                <a
                  href={`https://etherscan.io/address/${c.address}`}
                  className="break-all font-mono text-sm text-[color:var(--link)] underline underline-offset-4"
                >
                  {c.address}
                </a>
              </li>
            ))}
          </ul>
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Events</dt>
        <dd>
          <code className={code}>Subscription</code> records a mint and <code className={code}>Redemption</code>{' '}
          records a redemption. The contract reports <code className={code}>depositUSDValue</code> and{' '}
          <code className={code}>redemptionUSDValue</code> in dollars scaled by 10<sup>18</sup>.
          These values require no separate price oracle.
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Legacy OUSG</dt>
        <dd>
          The legacy contract emits <code className={code}>InstantMint</code> and{' '}
          <code className={code}>InstantRedemption</code> events. USD value is the USDC amount in or out, with
          USDC taken at $1.
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">USDY</dt>
        <dd>
          The USDY InstantManager emits the same <code className={code}>Subscription</code> and{' '}
          <code className={code}>Redemption</code> events as OUSG. USDY history starts Dec 2025, when the contract
          went live.
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Week</dt>
        <dd>
          Weeks start Monday at 00:00 UTC, based on block timestamps. Charts include the partial week at the time of the reading. Totals beside each chart use the last complete week.
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Wallets</dt>
        <dd>
          Each <code className={code}>subscriber</code> or <code className={code}>redeemer</code> address
          counts once per week, even if it did both. One person may control several addresses. The count uses no KYC identifiers.
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Scope</dt>
        <dd>
          Only instant mints and redemptions on Ethereum count. This excludes secondary transfers, DEX trades and bridged balances
          (<a className="underline underline-offset-4" href="https://github.com/RahilBhavan/Ondo/blob/main/docs/DECISIONS.md#adr-005-ethereum-first-data-strategy">ADR-005</a>).
        </dd>

        <dt className="font-semibold text-[color:var(--ink)]">Source</dt>
        <dd>
          Event logs from the{' '}
          <a href="https://eth.blockscout.com/api-docs" className="text-[color:var(--link)] underline underline-offset-4">
            Blockscout logs API
          </a>
          , grouped by week in the{' '}
          <a className="underline underline-offset-4" href="https://github.com/RahilBhavan/Ondo/blob/main/src/lib/flowEvents.ts">event decoder</a>.
          See the equivalent{' '}
          <a className="underline underline-offset-4" href="https://github.com/RahilBhavan/Ondo/blob/main/queries/mint_redeem_volume.sql">SQL query</a>.
        </dd>
      </dl>
    </section>
  );
}
