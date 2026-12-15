import Link from 'next/link';

const SECTIONS = [
  { label: 'Overview', href: '/' },
  { label: 'Issuance', href: '/issuance' },
  { label: 'Ondo flows', href: '/flows' },
  { label: 'USDPT', href: '/usdpt' },
  { label: 'Summary', href: '/summary' },
] as const;

interface PageShellProps {
  brand: { label: string; href: string };
  links?: Array<{ label: string; href: string }>;
  activePath?: string;
  children: React.ReactNode;
}

export function PageShell({ brand, links = [], activePath = brand.href, children }: PageShellProps) {
  const contextualLinks = links.filter((link) => !SECTIONS.some((section) => section.href === link.href));

  return (
    <div className="min-h-dvh bg-[var(--paper)] font-sans text-[color:var(--body)]">
      <a href="#main-content" className="sr-only z-50 bg-[var(--citrus)] px-4 py-3 font-semibold text-[color:var(--ink)] focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <header className="border-b border-[color:var(--hairline)] print:hidden">
        <nav aria-label="Main navigation" className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 sm:px-6 lg:flex lg:gap-x-10">
          <Link href="/" className="inline-flex min-h-14 items-center gap-2.5 whitespace-nowrap text-[color:var(--ink)]">
            <span aria-hidden="true" className="grid size-7 place-items-center bg-[var(--brand-ink)] pb-0.5 font-display text-base font-extrabold text-[color:var(--citrus)]">rb.</span>
            <span className="font-display text-base font-extrabold tracking-[-0.02em]">Onchain flows</span>
          </Link>
          <ul className="col-span-2 row-start-2 flex items-center gap-x-2 overflow-x-auto whitespace-nowrap min-[365px]:gap-x-4 sm:gap-x-6 lg:overflow-visible">
            {SECTIONS.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={activePath === href ? 'page' : undefined}
                  className="inline-flex min-h-11 items-center border-b-2 border-transparent text-[13px] font-semibold text-[color:var(--mute)] hover:text-[color:var(--ink)] aria-[current=page]:border-[color:var(--ink)] aria-[current=page]:text-[color:var(--ink)]"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          {contextualLinks.length > 0 && (
            <ul className="col-start-2 row-start-1 ml-auto flex flex-wrap items-center gap-x-4">
              {contextualLinks.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center text-[13px] text-[color:var(--mute)] underline-offset-4 hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1200px] space-y-12 px-4 focus:outline-none sm:px-6 md:space-y-16 print:max-w-none print:space-y-0 print:px-0">
        {children}
      </main>
      <footer className="mx-auto mt-16 max-w-[1200px] px-4 sm:px-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[color:var(--hairline)] py-5 text-sm">
          <a href="https://www.rahilbhavan.com/" className="font-semibold text-[color:var(--ink)] underline-offset-4 hover:underline">Rahil Bhavan</a>
          <a href="https://github.com/RahilBhavan/Ondo" className="underline underline-offset-4">Source code</a>
        </div>
      </footer>
    </div>
  );
}
