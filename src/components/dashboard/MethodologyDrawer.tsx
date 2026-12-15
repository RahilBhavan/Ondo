const SECTIONS = [
  {
    title: 'Supply value',
    content: 'The site multiplies the supply on each tracked chain by the Ondo Oracle price on Ethereum. Wrapped versions already represented in those balances are excluded. This measure includes tokens held by issuers or intermediaries.',
  },
  {
    title: 'Holder balances',
    content: 'Blockscout supplies Ethereum holder balances and stellar.expert supplies Stellar USDY balances. Names come from the address registry or a published explorer tag.',
  },
  {
    title: 'Mint and redemption events',
    content: 'Blockscout provides Ethereum logs for the current and legacy OUSG InstantManagers and the USDY InstantManager. Dollar amounts come from the events. The four-week totals use complete Monday-to-Sunday UTC weeks.',
  },
  {
    title: 'Treasury product comparison',
    content: 'The Ondo row uses the tracked supply total. Peer values are sourced from DefiLlama. Coverage and redemption terms follow each issuer’s published definitions.',
  },
] as const;

export function MethodologyDrawer() {
  return (
    <section id="methodology" aria-labelledby="methodology-heading" className="scroll-mt-8 border-t border-[color:var(--hairline)] pt-5">
      <h2 id="methodology-heading" className="font-display text-2xl font-extrabold tracking-tight">Methodology</h2>
      <p className="mt-2 max-w-prose text-sm text-[color:var(--mute)]">
        Live means the upstream read succeeded. Last good carries a prior reading and its date. Estimates can combine sources or observation dates.
      </p>
      <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {SECTIONS.map(({ title, content }) => (
          <div key={title} className="border-t border-[color:var(--hairline)] pt-3">
            <dt className="font-semibold text-[color:var(--ink)]">{title}</dt>
            <dd className="mt-1 max-w-prose text-sm leading-relaxed">{content}</dd>
          </div>
        ))}
      </dl>
      <a href="https://github.com/RahilBhavan/Ondo/blob/main/docs/METHODOLOGY.md" className="mt-5 inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        Full methodology and contract sources
      </a>
    </section>
  );
}
