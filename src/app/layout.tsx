import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const plex = localFont({
  src: [
    {path: "../../public/research/fonts/IBMPlexSans-Regular.ttf", weight:"400"},
    {path: "../../public/research/fonts/IBMPlexSans-SemiBold.ttf", weight:"600 900"},
  ],
  variable: "--font-plex",
});
const archivo = localFont({
  src:"../../public/research/fonts/Archivo-VF.ttf",
  variable: "--font-archivo",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Ondo operations",
  description:
    "OUSG and USDY balances, Ethereum subscription events and historical issuance research.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${plex.variable} ${archivo.variable} ${geistMono.variable} antialiased font-sans`}
      >
        {children}
      </body>
    </html>
  );
}
