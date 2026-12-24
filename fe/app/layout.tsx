import type { Metadata } from "next";
import { Fraunces, Inter, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { LAMP_SCRIPT } from "@/lib/lamp";
import { Opening } from "@/components/Opening";
import { SmoothScroll } from "@/components/SmoothScroll";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const plex = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Drawee: check the company, not the address",
  description: "Binds a Stellar payout address to a registered company (LEI from GLEIF). Stellar testnet.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${fraunces.variable} ${inter.variable} ${plex.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LAMP_SCRIPT }} />
      </head>
      <body className="font-sans">
        <SmoothScroll />
        {children}
        <Opening />
      </body>
    </html>
  );
}
