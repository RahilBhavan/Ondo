# Onchain flows design

Rahil Bhavan’s Proofline 1.0.0 owns this independent research site. Onchain flows is a project title separate from any issuer.

A reader should be able to find a number, see what it measures and when it was read, and reach the source or download the rows from the same page.

- Reading surfaces use paper `#F4F5EF` and white. The main ink is `#142E28`. Citrus `#DFFF5E` highlights a finding or an active surface. It needs a dark edge or a direct label on paper. Use quieter ink tones for reference marks. The reading surface stays light across operating system appearances.
- Archivo is the display face. IBM Plex Sans is used for reading and controls. Tabular figures and Geist Mono help compare amounts and read addresses. The bundled Proofline fonts retain their licenses.
- Separate sections with spacing and a rule where needed. Use containers for a chart and its controls when the grouping makes the result easier to read. Give figures a named comparison, direct labels and a common zero for length encodings. Keep tables usable with a keyboard.
- Put source, date, coverage and units close to each figure. A snapshot carries its own date. Cached and mixed data must remain recognizable. Gross Ethereum token events, all-chain supply, reserve attestations and cash payouts answer different questions.
- Verify the production artifact at 320 px, a typical phone width and a desktop width. Check the issuance filters, CCTP toggle, keyboard controls and exact CSV. Check the USDPT page and the A4 summary separately.

`src/app/globals.css` contains shared roles. `PageShell` provides navigation, the skip link and the source footer.
