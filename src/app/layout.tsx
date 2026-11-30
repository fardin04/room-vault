import type { Metadata } from "next";
import { headers } from "next/headers";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: { default: "RoomVault", template: "%s · RoomVault" },
  description: "Book a classroom, lab or seminar room at Presidency University",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The proxy sets a per-request CSP nonce; next-themes needs it for its inline script.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning className={`${plexSans.variable} ${plexMono.variable} h-full`}>
      <body className="min-h-full bg-bg text-fg">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
