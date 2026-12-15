import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const archivo = localFont({
  src: './fonts/Archivo-VF.woff2',
  variable: '--font-archivo',
  weight: '100 900',
  display: 'swap',
});

const plex = localFont({
  src: [
    { path: './fonts/IBMPlexSans-Regular.woff2', weight: '400' },
    { path: './fonts/IBMPlexSans-SemiBold.woff2', weight: '600' },
  ],
  variable: '--font-plex',
  display: 'swap',
});

const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
  preload: false,
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Onchain flows · Rahil Bhavan', template: '%s · Onchain flows' },
  description: 'Independent research on stablecoin issuance, Ondo fund flows and USDPT reserves, with dated sources and downloadable data.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${plex.variable} ${archivo.variable} ${geistMono.variable} antialiased font-sans`}>
        {children}
      </body>
    </html>
  );
}
