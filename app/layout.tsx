import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const cabinetGrotesk = localFont({
  src: [
    { path: "./fonts/cabinet-grotesk-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/cabinet-grotesk-800.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});

const satoshi = localFont({
  src: [
    { path: "./fonts/satoshi-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/satoshi-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/satoshi-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/CYBER-CHRONICAL";
const title = "Cyber Chronicle | Trusted Cybersecurity News. Simplified.";
const description = "Clear, source-linked cybersecurity news for students and everyday readers.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nikhilesh-cs.github.io"),
  title,
  description,
  applicationName: "Cyber Chronicle",
  manifest: `${basePath}/manifest.webmanifest`,
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Cyber Chronicle" },
  formatDetection: { telephone: false },
  icons: { icon: `${basePath}/favicon.svg`, shortcut: `${basePath}/favicon.svg` },
  openGraph: {
    title,
    description,
    type: "website",
    url: `${basePath}/`,
    images: [{ url: `${basePath}/og.png`, width: 1728, height: 911, alt: "Cyber Chronicle trusted cybersecurity news" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [`${basePath}/og.png`] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${cabinetGrotesk.variable} ${satoshi.variable}`}>
      <body>{children}</body>
    </html>
  );
}
